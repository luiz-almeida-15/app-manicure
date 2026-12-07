# App da Manicure

App web instalável (PWA) para manicures autônomas: agenda, leads, clientes, caixa e gastos.
Funciona no Safari do iPhone ("Adicionar à Tela de Início") e no Android.

- Sem etapa de build: HTML, CSS e JavaScript puros (Preact + htm em `vendor/`).
- Login e dados: Supabase (Auth + tabela `user_data`, uma linha por manicure, protegida por RLS).
  Rode `supabase.sql` no SQL Editor do projeto e preencha `config.js` com a URL e a chave anon.
- Sem `config.js` preenchido, o app roda em "modo teste", salvando só no aparelho.
- Ao mudar arquivos, aumente `CACHE` em `sw.js` para os aparelhos pegarem a versão nova.

## Ler gasto por foto (nota fiscal, cupom ou produtos)

- No aparelho (`nota.js`): reduz as fotos e procura o QR code da NFC-e com `vendor/jsqr.js` (grátis, sem internet).
  A chave de acesso da nota evita lançar a mesma nota duas vezes.
- No servidor: Supabase Edge Function `supabase/functions/ler-nota` chama o Claude (visão) e devolve loja, data,
  itens, valores e forma de pagamento em JSON. Com QR, ela busca a consulta pública da Sefaz e usa como fonte oficial.
- Para ligar: em Supabase > Edge Functions, crie a função `ler-nota` com o código de `index.ts`
  (desligue "Verify JWT", a função confere o login sozinha) e, em Secrets, adicione `ANTHROPIC_API_KEY`.
  Opcional: `ANTHROPIC_MODEL` para trocar o modelo (padrão `claude-opus-5-5`).
- A chave da IA nunca fica no app (o repositório é público).
