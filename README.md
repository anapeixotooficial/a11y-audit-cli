# A11y-Audit CLI

> **Auditor automÃ¡tico de acessibilidade WCAG 2.1 (NÃ­vel AA) para CI/CD e educaÃ§Ã£o**, com relatÃ³rios didÃ¡ticos de correÃ§Ã£o em portuguÃªs do Brasil (`pt-BR`), sem dependÃªncia de navegadores pesados.

[![License: Apache-2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-22%2B-339933.svg)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6.svg)](https://www.typescriptlang.org/)

---

## Por que usar o A11y-Audit CLI?

Grande parte das barreiras de acessibilidade na web nasce durante o desenvolvimento cotidiano de pÃ¡ginas HTML e CSS â€” imagens sem texto alternativo, formulÃ¡rios sem rÃ³tulos, baixo contraste de cores e hierarquia quebrada de cabeÃ§alhos.

O **A11y-Audit CLI** foi projetado para ser rÃ¡pido, determinÃ­stico e educativo:

- **Zero navegador headless em tempo de auditoria:** analisa HTML e CSS diretamente via Ã¡rvore DOM (`node-html-parser`) em milissegundos.
- **8 regras essenciais da WCAG 2.1 AA** com fÃ³rmula real de luminÃ¢ncia relativa W3C para cÃ¡lculo de contraste.
- **Guias didÃ¡ticos em `pt-BR` ("Como corrigir"):** cada violaÃ§Ã£o explica o impacto e mostra exatamente o cÃ³digo recomendado para corrigir.
- **Pronto para CI/CD:** cÃ³digos de saÃ­da configurÃ¡veis (`--fail-on critical|serious|moderate|none`) e **GitHub Action** reutilizÃ¡vel (`action.yml`).
- **RelatÃ³rios mÃºltiplos:** saÃ­da colorida no terminal (`console`), estruturada (`json`) e relatÃ³rio web autossuficiente (`html` â€” ele mesmo 100% conforme Ã  WCAG 2.1 AA).

---

## Regras WCAG 2.1 AA Implementadas

| CÃ³digo | CritÃ©rio WCAG 2.1 | Severidade | O que Ã© verificado |
| --- | --- | --- | --- |
| `WCAG-1.1.1` | 1.1.1 ConteÃºdo NÃ£o Textual (A) | `critical` | `<img>` sem `alt` ou com `alt=""` sem `role="presentation"` / `role="none"` |
| `WCAG-1.3.1` | 1.3.1 InformaÃ§Ãµes e RelaÃ§Ãµes (A) | `serious` | `<input>`, `<select>` e `<textarea>` sem `<label for>`, `<label>` envolvente ou `aria-label` |
| `WCAG-1.4.3` | 1.4.3 Contraste MÃ­nimo (AA) | `serious` | FÃ³rmula real de luminÃ¢ncia relativa W3C (`>= 4.5:1` texto normal, `>= 3.0:1` texto grande) |
| `WCAG-2.4.1` | 2.4.1 Ignorar Blocos (A) | `moderate` | AusÃªncia de marco `<main>` (ou `role="main"`) e ausÃªncia de link de salto (`skip-link`) |
| `WCAG-2.4.2` | 2.4.2 PÃ¡gina com TÃ­tulo (A) | `serious` | Documento sem `<title>` ou com `<title>` vazio |
| `WCAG-2.4.6` | 2.4.6 CabeÃ§alhos e RÃ³tulos (AA) | `moderate` | Saltos de nÃ­vel de cabeÃ§alho (ex.: `<h1>` para `<h3>`) ou mÃºltiplos `<h1>` |
| `WCAG-3.1.1` | 3.1.1 Idioma da PÃ¡gina (A) | `serious` | Elemento `<html>` sem atributo `lang` vÃ¡lido |
| `WCAG-4.1.2` | 4.1.2 Nome, FunÃ§Ã£o, Valor (A) | `critical` | `<button>` ou `<a>` vazio sem texto visÃ­vel, `aria-label`, `title` ou `<img alt>` |

---

## InstalaÃ§Ã£o e Uso RÃ¡pido

### PrÃ©-requisitos
- Node.js **22+**

### Instalar dependÃªncias
```bash
npm install
```

### Executar auditoria nos exemplos inclusos
```bash
# PÃ¡gina com violaÃ§Ãµes propositais (falha com exit code 1)
npm run audit -- examples/bad-page.html

# PÃ¡gina 100% acessÃ­vel (aprova com exit code 0)
npm run audit -- examples/good-page.html

# Gerar relatÃ³rio HTML acessÃ­vel de uma pasta inteira
npm run audit -- examples --format html --output audit-report.html --fail-on none

# Gerar saÃ­da em JSON para integraÃ§Ã£o em pipelines
npm run audit -- examples/bad-page.html --format json --fail-on critical
```

### OpÃ§Ãµes da Linha de Comando

| OpÃ§Ã£o | Valores | PadrÃ£o | DescriÃ§Ã£o |
| --- | --- | --- | --- |
| `<arquivo-ou-diretorio>` | caminho | obrigatÃ³rio | Arquivo `.html`/`.htm` ou diretÃ³rio analisado recursivamente |
| `--format` | `console`, `json`, `html` | `console` | Formato do relatÃ³rio gerado |
| `--fail-on` | `critical`, `serious`, `moderate`, `none` | `serious` | Severidade mÃ­nima que faz o comando retornar cÃ³digo de saÃ­da `1` |
| `--output`, `-o` | caminho | `audit-report.html` (no modo `html`) | Caminho do arquivo de saÃ­da |
| `--help`, `-h` | â€” | â€” | Exibe a ajuda no terminal |
| `--version`, `-v` | â€” | â€” | Exibe a versÃ£o instalada |

---

## Uso como GitHub Action (CI/CD)

Qualquer repositÃ³rio pode adicionar a auditoria WCAG 2.1 AA ao seu workflow usando o `action.yml` deste projeto:

```yaml
name: Auditoria de Acessibilidade
on: [push, pull_request]

jobs:
  a11y:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Auditar pÃ¡ginas HTML (WCAG 2.1 AA)
        uses: anapeixotooficial/a11y-audit-cli@v0.1.0
        with:
          target: 'public'
          fail-on: 'serious'
          format: 'html'
          output: 'audit-report.html'
```

---

## Scripts de Qualidade e DocumentaÃ§Ã£o

```bash
npm run lint        # VerificaÃ§Ã£o ESLint (src, tests, scripts)
npm run typecheck   # Checagem estÃ¡tica TypeScript (tsc --noEmit)
npm run test        # SuÃ­te completa Vitest (regras, contraste, reporters, CLI)
npm run build       # CompilaÃ§Ã£o para dist/
npm run docs:manual # Gera docs/manual/Manual-de-Uso.pdf
```

---

## Documentos e EntregÃ¡veis Inclusos

- **Manual de Uso (PDF):** [`docs/manual/Manual-de-Uso.pdf`](docs/manual/Manual-de-Uso.pdf) (fonte em [`docs/manual/manual.md`](docs/manual/manual.md))

---

## LicenÃ§a

DistribuÃ­do sob a licenÃ§a **Apache-2.0**. Consulte o arquivo [`LICENSE`](LICENSE) para mais informaÃ§Ãµes.

Copyright Â© 2026 **Ana Peixoto**.
