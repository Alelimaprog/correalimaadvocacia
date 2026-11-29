# Edições da newsletter (NEW-002)

Uma edição = um arquivo `AAAA-MM.json` nesta pasta:

```json
{
  "slug": "2026-12",
  "assunto": "Artigos novos do site — dezembro de 2026",
  "titulo": "Artigos novos do site",
  "intro": "Uma frase neutra de abertura, sem oferta de serviço.",
  "itens": [
    { "titulo": "Título do artigo", "url": "/blog/slug/", "resumo": "Uma ou duas frases." }
  ],
  "aprovada": false,
  "enviada": false
}
```

Regras (Provimento CFOAB 205/2021 e LGPD):
- Só aviso de conteúdo já publicado no site. Sem oferta de serviço, sem análise de caso, sem promessa de resultado, sem chamada para contratar.
- Os links apontam para páginas já no ar (o script confere o build antes de enviar).
- `aprovada: true` só depois que o Alexandre ler a edição. O envio a todos é recusado sem isso.
- Envio: GitHub > Actions > "Enviar newsletter" > Run workflow. Primeiro com `modo = teste` (vai só para contato@), depois `modo = todos` e `confirmar = ENVIAR`.
- Depois do envio a todos, marcar `enviada: true` e a data em `enviada_em` (o script recusa reenviar edição marcada).
