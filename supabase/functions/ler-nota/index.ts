// Supabase Edge Function "ler-nota": recebe fotos de uma nota fiscal/cupom (ou de produtos)
// e devolve os itens, valores, data e loja em JSON para o app preencher o gasto.
//
// A chave da Anthropic fica só aqui no servidor (segredo ANTHROPIC_API_KEY), nunca no app.
// Segredo opcional ANTHROPIC_MODEL troca o modelo sem mexer no app (padrão: claude-opus-5-5).
// Publicar com "Verify JWT" desligado: a função confere o login da manicure por conta própria.
import Anthropic from 'npm:@anthropic-ai/sdk@1.17.0';

const CATS = ['Material', 'Esmaltes', 'Descartáveis', 'Equipamento', 'Curso', 'Outros'];
const METHODS = ['Pix', 'Dinheiro', 'Débito', 'Crédito', ''];
const MAX_IMAGES = 4;
const MAX_IMAGE_B64 = 6_000_000; // ~4,5 MB por foto (o app já manda reduzida)

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['kind', 'store', 'cnpj', 'date', 'items', 'discount', 'total', 'method', 'cat', 'desc', 'notes'],
  properties: {
    kind: { type: 'string', enum: ['nota', 'produtos', 'outro'], description: 'nota = cupom/nota fiscal/recibo; produtos = foto dos produtos sem nota; outro = não é compra' },
    store: { type: 'string', description: 'Nome fantasia da loja (curto, como a pessoa chamaria). Vazio se não aparecer.' },
    cnpj: { type: 'string', description: 'CNPJ da loja só com dígitos, ou vazio' },
    date: { type: 'string', description: 'Data da compra AAAA-MM-DD, ou vazio se não aparecer' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'qty', 'unit', 'unitPrice', 'total', 'cat'],
        properties: {
          name: { type: 'string', description: 'Nome legível do produto, sem códigos, abreviações desfeitas (ex.: "Esmalte Risqué Vermelho 8ml")' },
          qty: { type: 'number' },
          unit: { type: 'string', description: 'un, cx, pct, ml, g, kg, l...' },
          unitPrice: { type: 'number', description: 'Preço unitário em reais; 0 se não houver preço' },
          total: { type: 'number', description: 'Valor total do item em reais já com desconto do item; 0 se não houver preço' },
          cat: { type: 'string', enum: CATS }
        }
      }
    },
    discount: { type: 'number', description: 'Desconto geral da nota em reais (positivo), 0 se não houver' },
    total: { type: 'number', description: 'Valor pago (total da nota). Se só houver produtos sem preço, 0.' },
    method: { type: 'string', enum: METHODS, description: 'Forma de pagamento se aparecer na nota; vazio se não aparecer' },
    cat: { type: 'string', enum: CATS, description: 'Tipo que mais pesa no valor da compra' },
    desc: { type: 'string', description: 'Resumo curto do que foi comprado, até 60 caracteres (ex.: "Esmaltes, acetona e lixas")' },
    notes: { type: 'string', description: 'Aviso curto para a manicure se algo ficou ilegível ou incerto; vazio se tudo certo' }
  }
};

const SYSTEM = `Você lê compras de uma manicure autônoma no Brasil para lançar como gasto no app dela.
Recebe uma ou mais fotos (partes da mesma nota fiscal, cupom NFC-e, recibo ou foto dos produtos) e, às vezes, o texto da consulta oficial da Sefaz obtido pelo QR code da nota.
Regras:
- Se houver texto da Sefaz, ele é a fonte oficial de itens, valores, loja e data; use as fotos para completar.
- Valores em reais como número (12,90 -> 12.9). Não invente preço: sem preço visível, use 0.
- Desfaça abreviações de cupom quando tiver certeza (ESM -> Esmalte, ACET -> Acetona, ALG -> Algodão); senão mantenha o texto.
- Categorias: Esmaltes (esmaltes, base, top coat, extra brilho); Descartáveis (lixas, palitos, algodão, luvas, toalhas, espátulas descartáveis, papel); Material (acetona, removedor, cutícula, alicate de reposição, produtos de uso); Equipamento (cabine, motor, estufa, autoclave, móveis); Curso (cursos, apostilas); Outros (o resto, inclusive itens pessoais e de mercado).
- Data no formato AAAA-MM-DD. Notas brasileiras usam DD/MM/AAAA.
- Se for foto de produtos sem nota, liste os produtos (marca, cor, tamanho) com quantidade e preço 0, a menos que haja etiqueta de preço.
- Seja fiel ao que está escrito. Se algo estiver cortado ou ilegível, diga em notes.`;

// Busca o texto da consulta pública da NFC-e (link do QR code). Só aceita sites do governo (.gov.br).
async function sefazText(qr: string): Promise<string> {
  let url: URL;
  try { url = new URL(qr); } catch { return ''; }
  if (!/^https?:$/.test(url.protocol) || !url.hostname.endsWith('.gov.br')) return '';
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000), redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0 (leitor de NFC-e)' } });
    if (!res.ok) return '';
    const html = await res.text();
    const text = html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<(br|\/tr|\/p|\/div|\/li|\/h\d)[^>]*>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#\d+;/g, ' ')
      .replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
    // Página sem itens (captcha, erro) não ajuda
    return /R\$|Vl\.|Valor|Qtde/i.test(text) ? text.slice(0, 40_000) : '';
  } catch { return ''; }
}

async function userOk(req: Request): Promise<boolean> {
  const auth = req.headers.get('Authorization') || '';
  const apikey = req.headers.get('apikey') || Deno.env.get('SUPABASE_ANON_KEY') || '';
  const base = Deno.env.get('SUPABASE_URL');
  if (!auth.startsWith('Bearer ') || !base) return false;
  try {
    const res = await fetch(base + '/auth/v1/user', { headers: { apikey, Authorization: auth } });
    return res.ok;
  } catch { return false; }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return reply(405, { error: 'Use POST.' });
  if (!(await userOk(req))) return reply(401, { error: 'Entre na sua conta de novo para ler a nota.' });

  const key = Deno.env.get('ANTHROPIC_API_KEY');
  if (!key) return reply(503, { error: 'A leitura por foto ainda não foi ligada no servidor.', code: 'no_key' });

  let body: { images?: { data: string; type: string }[]; qr?: string };
  try { body = await req.json(); } catch { return reply(400, { error: 'Pedido inválido.' }); }
  const images = (body.images || []).filter((i) => i && typeof i.data === 'string' && /^image\/(jpeg|png|webp)$/.test(i.type));
  if (!images.length && !body.qr) return reply(400, { error: 'Mande pelo menos uma foto.' });
  if (images.length > MAX_IMAGES) return reply(400, { error: 'No máximo ' + MAX_IMAGES + ' fotos por nota.' });
  if (images.some((i) => i.data.length > MAX_IMAGE_B64)) return reply(400, { error: 'Foto grande demais.' });

  const sefaz = body.qr ? await sefazText(String(body.qr)) : '';
  const content: Anthropic.Beta.BetaContentBlockParam[] = images.map((i) => ({
    type: 'image', source: { type: 'base64', media_type: i.type as 'image/jpeg', data: i.data }
  }));
  content.push({
    type: 'text',
    text: (sefaz ? 'Texto da consulta oficial da Sefaz (QR code da nota):\n<sefaz>\n' + sefaz + '\n</sefaz>\n\n' : '') +
      (images.length > 1 ? 'As ' + images.length + ' fotos são partes da mesma compra. ' : '') +
      'Extraia os dados desta compra. Hoje é ' + new Date().toISOString().slice(0, 10) + '.'
  });

  const client = new Anthropic({ apiKey: key });
  const params = {
    model: Deno.env.get('ANTHROPIC_MODEL') || 'claude-opus-5-5',
    max_tokens: 16000,
    system: SYSTEM,
    messages: [{ role: 'user' as const, content }],
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } }
  };

  let msg;
  try {
    // Se o modelo recusar por engano, o servidor da Anthropic tenta outro modelo na mesma chamada.
    // deno-lint-ignore no-explicit-any
    msg = await client.beta.messages.create({ ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' } as any);
  } catch (e) {
    if (e instanceof Anthropic.BadRequestError && /fallback/i.test(String(e.message))) {
      // deno-lint-ignore no-explicit-any
      try { msg = await client.beta.messages.create(params as any); } catch (e2) { return failure(e2); }
    } else return failure(e);
  }

  if (msg.stop_reason === 'refusal') return reply(422, { error: 'Não consegui ler essa foto. Tente outra foto ou lance à mão.' });
  const text = msg.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
  let data;
  try { data = JSON.parse(text); } catch { return reply(502, { error: 'A leitura veio incompleta. Tente de novo.' }); }
  return reply(200, { ...data, sefaz: !!sefaz });
});

function failure(e: unknown) {
  console.error(e);
  if (e instanceof Anthropic.AuthenticationError) return reply(503, { error: 'A chave da IA no servidor não é válida.', code: 'bad_key' });
  if (e instanceof Anthropic.RateLimitError) return reply(429, { error: 'Muitas leituras seguidas. Espere um minuto e tente de novo.' });
  if (e instanceof Anthropic.APIError && e.status === 402) return reply(503, { error: 'Acabou o crédito da IA. Recarregue na Anthropic.', code: 'no_credit' });
  if (e instanceof Anthropic.BadRequestError && /credit/i.test(String(e.message))) return reply(503, { error: 'Acabou o crédito da IA. Recarregue na Anthropic.', code: 'no_credit' });
  if (e instanceof Anthropic.APIConnectionError) return reply(502, { error: 'Não consegui falar com a IA agora. Tente de novo.' });
  return reply(500, { error: 'Erro ao ler a nota. Tente de novo ou lance à mão.' });
}
