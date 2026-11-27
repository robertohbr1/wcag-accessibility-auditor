import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import {
  analyzeAmbiguousText,
  analyzeGenderNeutralText,
  analyzePlainLanguage,
  computePortugueseFleschScore,
  runAccessibilityAudit,
  serializeReportToCsv,
  serializeReportToHtml,
  serializeReportToJson,
} from '../src/lib';

function createLayoutDom(htmlBody: string, lang = 'pt-BR'): { doc: Document; win: Window } {
  const dom = new JSDOM(
    `<!DOCTYPE html><html lang="${lang}"><head><title>Teste Linguagem</title></head><body>${htmlBody}</body></html>`,
    {
      url: 'https://intranet.empresa.local/sistema',
    },
  );
  Object.defineProperty(dom.window.HTMLElement.prototype, 'getBoundingClientRect', {
    configurable: true,
    value: () => ({
      top: 20,
      left: 20,
      width: 320,
      height: 28,
      right: 340,
      bottom: 48,
      x: 20,
      y: 20,
      toJSON: () => ({}),
    }),
  });
  return {
    doc: dom.window.document,
    win: dom.window as unknown as Window,
  };
}

describe('Linguagem Simples, Sem Gênero e Textos Dúbios', () => {
  it('não sinaliza textos já simples, claros e sem jargões ou dubiedade', () => {
    const { doc, win } = createLayoutDom(`
      <main>
        <h1>MEUS PEDIDOS</h1>
        <p>Clique em Salvar para guardar seu pedido. Você recebe o número na hora.</p>
        <button type="button">Salvar pedido</button>
      </main>
    `);

    const result = analyzePlainLanguage(doc, win);
    expect(result.findings).toHaveLength(0);
    expect(result.issues).toHaveLength(0);
  });

  it('detecta juridiquês, jargões técnicos, siglas sem explicação e frases longas com Versão Atual e Versão Sugerida', () => {
    const { doc, win } = createLayoutDom(`
      <main>
        <p>Outrossim, faz-se mister efetuar o pagamento da solicitação doravante.</p>
        <p>Realize o upload do payload para o endpoint da DPOG e envie o CPF em PDF conforme a LGPD.</p>
        <p>Conselho Nacional de Justiça (CNJ) orienta consultar a base <abbr title="Sistema Eletrônico de Informações">SEI</abbr> antes de abrir o chamado.</p>
        <p>Este procedimento administrativo exige que cada unidade encaminhe o formulário assinado pela chefia imediata acompanhado do comprovante atualizado e da justificativa técnica detalhada; sendo que a análise inicial ocorre somente após a conferência integral.</p>
      </main>
    `);

    const result = analyzePlainLanguage(doc, win);
    const simpleFindings = result.findings.filter((f) => f.kind === 'plain-language');
    expect(simpleFindings.length).toBe(3);

    expect(simpleFindings[0].currentText).toContain('Outrossim');
    expect(simpleFindings[0].suggestedText.toLowerCase()).toContain('além disso');
    expect(simpleFindings[0].suggestedText.toLowerCase()).toContain('é necessário');
    expect(simpleFindings[0].suggestedText.toLowerCase()).toContain('pagar');
    expect(simpleFindings[0].suggestedText.toLowerCase()).toContain('a partir de agora');

    expect(simpleFindings[1].currentText).toContain('DPOG');
    expect(simpleFindings[1].suggestedText.toLowerCase()).toContain('envio de arquivo');
    expect(simpleFindings[1].suggestedText.toLowerCase()).toContain('dados enviados');
    expect(simpleFindings[1].suggestedText.toLowerCase()).toContain('endereço do serviço');
    expect(simpleFindings[1].suggestedText).toContain('DPOG (explicar sigla)');
    expect(simpleFindings[1].suggestedText).toContain('CPF');
    expect(simpleFindings[1].suggestedText).toContain('PDF');
    expect(simpleFindings[1].suggestedText).toContain('Lei Geral de Proteção de Dados (LGPD)');

    // CNJ e SEI foram explicados no documento, portanto esse parágrafo não deve ser sinalizado
    expect(simpleFindings.some((f) => f.currentText.includes('Conselho Nacional de Justiça'))).toBe(
      false,
    );

    expect(simpleFindings[2].reasons.some((r) => r.includes('Frase longa'))).toBe(true);
    expect(simpleFindings[2].readabilityScore).toBeDefined();
    expect(computePortugueseFleschScore('Texto curto. Fácil de ler.')).toBeGreaterThan(
      computePortugueseFleschScore(
        'Consectariamente, torna-se imprescindível a protocolização tempestiva da documentação comprobatória pertinente.',
      ),
    );
  });

  it('sugere linguagem sem gênero apenas quando seguro e preserva nomes próprios, termos de TI e pronomes acoplados', () => {
    const alunoSimples = analyzeGenderNeutralText('Aluno');
    expect(alunoSimples.hasSuggestion).toBe(true);
    expect(alunoSimples.suggestedText).toBe('Estudante');

    const alunoAprovado = analyzeGenderNeutralText('O aluno aprovado deve aguardar o avaliador.');
    expect(alunoAprovado.hasSuggestion).toBe(true);
    expect(alunoAprovado.suggestedText).toBe(
      'A pessoa estudante aprovada deve aguardar a pessoa avaliadora.',
    );

    const servidorHumano = analyzeGenderNeutralText(
      'Acesse o portal do servidor público para pedir férias.',
    );
    expect(servidorHumano.hasSuggestion).toBe(true);
    expect(servidorHumano.suggestedText).toContain('pessoa servidora');

    const saudacao = analyzeGenderNeutralText('Sejam bem-vindos ao sistema.');
    expect(saudacao.hasSuggestion).toBe(true);
    expect(saudacao.suggestedText).toBe('Boas-vindas ao sistema.');

    // Proteções contra falsos positivos e dubiedade
    expect(analyzeGenderNeutralText('Fale com o avaliador João da Silva.').hasSuggestion).toBe(
      false,
    );
    expect(
      analyzeGenderNeutralText('Orientação para aluno(a) e para alunos e alunas.').hasSuggestion,
    ).toBe(false);
    expect(analyzeGenderNeutralText('Erro no servidor web de banco de dados.').hasSuggestion).toBe(
      false,
    );
    expect(analyzeGenderNeutralText('Informe o nome de usuário e senha.').hasSuggestion).toBe(
      false,
    );
    expect(
      analyzeGenderNeutralText('Timeout no cliente HTTP ao consultar a API.').hasSuggestion,
    ).toBe(false);
    expect(
      analyzeGenderNeutralText('Quando o aluno enviar o pedido, ele recebe o protocolo por e-mail.')
        .hasSuggestion,
    ).toBe(false);
  });

  it('detecta textos dúbios e sugere redação mais clara sem gerar falsos positivos', () => {
    const duplaNegacao = analyzeAmbiguousText('Não deixe de enviar o documento.');
    expect(duplaNegacao.isAmbiguous).toBe(true);
    expect(duplaNegacao.suggestedText.toLowerCase()).toContain('lembre-se de');

    const naoPodeDeixar = analyzeAmbiguousText('O sistema não pode deixar de registrar o log.');
    expect(naoPodeDeixar.isAmbiguous).toBe(true);
    expect(naoPodeDeixar.suggestedText.toLowerCase()).toContain('precisa');

    const contraditorio = analyzeAmbiguousText('Deseja cancelar a exclusão do registro?');
    expect(contraditorio.isAmbiguous).toBe(true);
    expect(contraditorio.suggestedText).toContain('manter o item ou excluir definitivamente');

    const possessivo = analyzeAmbiguousText('O avaliador deve enviar sua nota ao aluno.');
    expect(possessivo.isAmbiguous).toBe(true);
    expect(possessivo.suggestedText).toContain('especificar de quem:');
    expect(possessivo.suggestedText).toContain('pessoa avaliadora');
    expect(possessivo.suggestedText).toContain('pessoa estudante');

    const oMesmoPronominal = analyzeAmbiguousText('Anexe o formulário e envie o mesmo ao setor.');
    expect(oMesmoPronominal.isAmbiguous).toBe(true);
    expect(oMesmoPronominal.suggestedText).toContain('esse item [especifique qual]');

    // "na mesma página" é uso legítimo (adjetivo), não pronominal ambíguo
    expect(
      analyzeAmbiguousText('Confira os dados na mesma página antes de salvar.').isAmbiguous,
    ).toBe(false);

    const prazoVago = analyzeAmbiguousText('Envie o comprovante em tempo hábil.');
    expect(prazoVago.isAmbiguous).toBe(true);
    expect(prazoVago.suggestedText).toContain('prazo definido');

    const erroGenerico = analyzeAmbiguousText('Erro ao processar.');
    expect(erroGenerico.isAmbiguous).toBe(true);
    expect(erroGenerico.suggestedText).toContain('informe o motivo');

    const eOu = analyzeAmbiguousText('Anexar PDF e/ou XML.');
    expect(eOu.isAmbiguous).toBe(true);
    expect(eOu.suggestedText).toBe('Anexar PDF, XML ou ambos.');

    const gerundios = analyzeAmbiguousText(
      'Acessando a tela, preenchendo os campos, anexando o arquivo e enviando o pedido.',
    );
    expect(gerundios.isAmbiguous).toBe(true);
    expect(gerundios.reasons.some((r) => r.includes('gerúndios'))).toBe(true);
  });

  it('integra com runAccessibilityAudit, respeita ignoredRuleIds e exporta em JSON, CSV e HTML', () => {
    const { doc, win } = createLayoutDom(`
      <a href="#conteudo">Ir para conteúdo</a>
      <main id="conteudo">
        <h1>Formulário de Solicitação</h1>
        <p>O aluno deve enviar o mesmo em tempo hábil.</p>
        <p>Clique em Enviar para concluir.</p>
      </main>
    `);

    const report = runAccessibilityAudit(doc, win);
    expect(report.summary.plainLanguageIssuesCount).toBeGreaterThanOrEqual(2);
    expect(report.summary.totalPlainLanguageFindings).toBe(report.plainLanguageFindings?.length);
    expect(report.plainLanguageFindings?.some((f) => f.kind === 'gender-neutral')).toBe(true);
    expect(report.plainLanguageFindings?.some((f) => f.kind === 'ambiguous-text')).toBe(true);
    expect(
      report.plainLanguageFindings?.some((f) => f.currentText.includes('Clique em Enviar')),
    ).toBe(false);

    const json = serializeReportToJson(report);
    expect(json).not.toContain('"elementRef"');
    const parsed = JSON.parse(json) as { plainLanguageFindings?: Array<{ suggestedText: string }> };
    expect(parsed.plainLanguageFindings?.length).toBeGreaterThanOrEqual(2);

    const csv = serializeReportToCsv(report);
    expect(csv).toContain('Linguagem_ID;Tipo;Motivos;Versao_Atual;Versao_Sugerida;Seletor_CSS');

    const html = serializeReportToHtml(report);
    expect(html).toContain('data-issue-cat="plain-language"');
    expect(html).toContain('Linguagem Simples, Sem Gênero e Clareza');
    expect(html).toContain('Versão Atual');
    expect(html).toContain('Versão Sugerida');

    const filteredReport = runAccessibilityAudit(doc, win, undefined, {
      ignoredRuleIds: [
        'gender-neutral-language',
        'ambiguous-text-clarity',
        'plain-language-complex-text',
      ],
    });
    expect(filteredReport.summary.plainLanguageIssuesCount).toBe(0);
    expect(filteredReport.plainLanguageFindings).toEqual([]);
  });
});
