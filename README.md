# Foxy Finances

App de finanças pessoais em português do Brasil, instalável (PWA) e que funciona **100% offline**: contas, cartões de crédito, categorias, metas, recorrências e relatórios, tudo no seu celular.

Endereço do app: https://vitor5bonelli.github.io/foxy-finances/

## Instalar no Android

1. Abra o endereço acima no **Chrome**.
2. Toque no menu **⋮** (canto superior direito).
3. Escolha **Instalar app** (ou **Adicionar à tela inicial**).
4. Abra o Foxy pelo ícone da raposa na tela inicial. Depois disso ele funciona sem internet.

## Onde ficam os dados

Seus dados ficam **somente no seu celular** (armazenamento do navegador). Nada é enviado para servidor algum.

Por isso, **faça backup toda semana**: o Chrome pode apagar os dados de sites quando o armazenamento do aparelho enche, e desinstalar o app ou limpar os dados do Chrome também apaga tudo.

- **Backup:** em *Mais → Backup e restauração → Exportar backup*. Guarde o arquivo no Google Drive.
- **Restaurar:** em *Mais → Backup e restauração → Restaurar backup*, escolha o arquivo exportado.

## Temas

O app vem com vários temas e dá para criar o seu. Veja [docs/THEMES.md](docs/THEMES.md) ou peça para o Claude gerar um tema novo seguindo esse guia.

## Desenvolvimento

```bash
npm install
npm run dev      # servidor de desenvolvimento
npm test         # testes (Vitest)
npm run build    # build de produção em dist/
npm run size     # build + verifica o limite de 150 KB de JS (gzip)
node scripts/make-icons.mjs   # regera os ícones em public/icons
```

O deploy é automático para o GitHub Pages a cada push na branch `main` (`.github/workflows/deploy.yml`).

## Atenção: não renomeie o repositório

O app é publicado em `/foxy-finances/`. Renomear o repositório muda o endereço do app e **deixa para trás os dados já instalados** (cada endereço tem seu próprio armazenamento). Se precisar renomear, exporte um backup antes e importe no novo endereço.
