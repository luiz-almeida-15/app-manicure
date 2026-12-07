# App da Manicure

App web instalável (PWA) para manicures autônomas: agenda, leads, clientes, caixa e gastos.
Funciona no Safari do iPhone ("Adicionar à Tela de Início") e no Android.

- Sem etapa de build: HTML, CSS e JavaScript puros (Preact + htm em `vendor/`).
- Login e dados: Supabase (Auth + tabela `user_data`, uma linha por manicure, protegida por RLS).
  Rode `supabase.sql` no SQL Editor do projeto e preencha `config.js` com a URL e a chave anon.
- Sem `config.js` preenchido, o app roda em "modo teste", salvando só no aparelho.
- Ao mudar arquivos, aumente `CACHE` em `sw.js` para os aparelhos pegarem a versão nova.
