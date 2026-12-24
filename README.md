# App da Manicure

App web instalável (PWA) para manicures autônomas: agenda, leads, clientes, caixa e gastos.
Funciona no Safari do iPhone ("Adicionar à Tela de Início") e no Android.

- Sem etapa de build: HTML, CSS e JavaScript puros (Preact + htm em `vendor/`).
- Login e dados: Supabase (Auth + tabela `user_data`, uma linha por manicure, protegida por RLS).
  Rode `supabase.sql` no SQL Editor do projeto e preencha `config.js` com a URL e a chave anon.
- Várias manicures: cada conta nova passa pelos "primeiros passos" (nome, horário, serviços, mensagens)
  e só enxerga os próprios dados (RLS por `auth.uid()`). Para outras pessoas receberem o e-mail de
  confirmação e de "esqueci a senha", o Supabase precisa de um SMTP próprio (Authentication > Emails > SMTP).
- Fotos dos trabalhos: `fotos.js` comprime (até 1280 px, uns 160 KB) e guarda no Supabase Storage, no espaço privado
  `fotos` (criado pelo `supabase.sql`), com cópia no aparelho. Em `user_data` fica só a anotação de cada foto.
- Sem `config.js` preenchido, o app roda em "modo teste", salvando só no aparelho.
- Ao mudar arquivos, aumente `CACHE` em `sw.js` para os aparelhos pegarem a versão nova.
