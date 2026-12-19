# A11y-Audit CLI

> **Auditor automático de acessibilidade WCAG 2.1 (Nível AA) para CI/CD e educação**, com relatórios didáticos de correção em português do Brasil (`pt-BR`), sem dependência de navegadores pesados.

[![License: Apache-2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-22%2B-339933.svg)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6.svg)](https://www.typescriptlang.org/)

---

## Por que usar o A11y-Audit CLI?

Grande parte das barreiras de acessibilidade na web nasce durante o desenvolvimento cotidiano de páginas HTML e CSS — imagens sem texto alternativo, formulários sem rótulos, baixo contraste de cores e hierarquia quebrada de cabeçalhos.

O **A11y-Audit CLI** foi projetado para ser rápido, determinístico e educativo:

- **Zero navegador headless em tempo de auditoria:** analisa HTML e CSS diretamente via árvore DOM (`node-html-parser`) em milissegundos.
- **8 regras essenciais da WCAG 2.1 AA** com fórmula real de luminância relativa W3C para cálculo de contraste.
- **Guias didáticos em `pt-BR` ("Como corrigir"):** cada violação explica o impacto e mostra exatamente o código recomendado para corrigir.
- **Pronto para CI/CD:** códigos de saída configuráveis (`--fail-on critical|serious|moderate|none`) e **GitHub Action** reutilizável (`action.yml`).
- **Relatórios múltiplos:** saída colorida no terminal (`console`), estruturada (`json`) e relatório web autossuficiente (`html` — ele mesmo 100% conforme à WCAG 2.1 AA).

---

## Regras WCAG 2.1 AA Implementadas

| Código | Critério WCAG 2.1 | Severidade | O que é verificado |
| --- | --- | --- | --- |
| `WCAG-1.1.1` | 1.1.1 Conteúdo Não Textual (A) | `critical` | `<img>` sem `alt` ou com `alt=""` sem `role="presentation"` / `role="none"` |
| `WCAG-1.3.1` | 1.3.1 Informações e Relações (A) | `serious` | `<input>`, `<select>` e `<textarea>` sem `<label for>`, `<label>` envolvente ou `aria-label` |
| `WCAG-1.4.3` | 1.4.3 Contraste Mínimo (AA) | `serious` | Fórmula real de luminância relativa W3C (`>= 4.5:1` texto normal, `>= 3.0:1` texto grande) |
| `WCAG-2.4.1` | 2.4.1 Ignorar Blocos (A) | `moderate` | Ausência de marco `<main>` (ou `role="main"`) e ausência de link de salto (`skip-link`) |
| `WCAG-2.4.2` | 2.4.2 Página com Título (A) | `serious` | Documento sem `<title>` ou com `<title>` vazio |
| `WCAG-2.4.6` | 2.4.6 Cabeçalhos e Rótulos (AA) | `moderate` | Saltos de nível de cabeçalho (ex.: `<h1>` para `<h3>`) ou múltiplos `<h1>` |
| `WCAG-3.1.1` | 3.1.1 Idioma da Página (A) | `serious` | Elemento `<html>` sem atributo `lang` válido |
| `WCAG-4.1.2` | 4.1.2 Nome, Função, Valor (A) | `critical` | `<button>` ou `<a>` vazio sem texto visível, `aria-label`, `title` ou `<img alt>` |

---

## Instalação e Uso Rápido

### Pré-requisitos
- Node.js **22+**

### Instalar dependências
```bash
npm install
```

### Executar auditoria nos exemplos inclusos
```bash
# Página com violações propositais (falha com exit code 1)
npm run audit -- examples/bad-page.html

# Página 100% acessível (aprova com exit code 0)
npm run audit -- examples/good-page.html

# Gerar relatório HTML acessível de uma pasta inteira
npm run audit -- examples --format html --output audit-report.html --fail-on none

# Gerar saída em JSON para integração em pipelines
npm run audit -- examples/bad-page.html --format json --fail-on critical
```

### Opções da Linha de Comando

| Opção | Valores | Padrão | Descrição |
| --- | --- | --- | --- |
| `<arquivo-ou-diretorio>` | caminho | obrigatório | Arquivo `.html`/`.htm` ou diretório analisado recursivamente |
| `--format` | `console`, `json`, `html` | `console` | Formato do relatório gerado |
| `--fail-on` | `critical`, `serious`, `moderate`, `none` | `serious` | Severidade mínima que faz o comando retornar código de saída `1` |
| `--output`, `-o` | caminho | `audit-report.html` (no modo `html`) | Caminho do arquivo de saída |
| `--help`, `-h` | — | — | Exibe a ajuda no terminal |
| `--version`, `-v` | — | — | Exibe a versão instalada |

---

## Uso como GitHub Action (CI/CD)

Qualquer repositório pode adicionar a auditoria WCAG 2.1 AA ao seu workflow usando o `action.yml` deste projeto:

```yaml
name: Auditoria de Acessibilidade
on: [push, pull_request]

jobs:
  a11y:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Auditar páginas HTML (WCAG 2.1 AA)
        uses: anapeixotooficial/a11y-audit-cli@v0.1.0
        with:
          target: 'public'
          fail-on: 'serious'
          format: 'html'
          output: 'audit-report.html'
```

---

## Scripts de Qualidade e Documentação

```bash
npm run lint        # Verificação ESLint (src, tests, scripts)
npm run typecheck   # Checagem estática TypeScript (tsc --noEmit)
npm run test        # Suíte completa Vitest (regras, contraste, reporters, CLI)
npm run build       # Compilação para dist/
npm run docs:manual # Gera docs/manual/Manual-de-Uso.pdf
```

---

## Documentos e Entregáveis Inclusos

- **Manual de Uso (PDF):** [`docs/manual/Manual-de-Uso.pdf`](docs/manual/Manual-de-Uso.pdf) (fonte em [`docs/manual/manual.md`](docs/manual/manual.md))

---

## Licença

Distribuído sob a licença **Apache-2.0**. Consulte o arquivo [`LICENSE`](LICENSE) para mais informações.

Copyright © 2026 **Ana Peixoto**.
