import type { AuditIssue } from '../types/audit';

type ReproIssueInput = Pick<
  AuditIssue,
  'ruleId' | 'category' | 'wcagCriterion' | 'selector' | 'title' | 'snippet'
>;

/**
 * Gera 3 passos objetivos ("Como reproduzir em 30s") para validação manual rápida por QA,
 * PO ou desenvolvedor diretamente no navegador.
 */
export function buildIssueReproductionSteps(issue: ReproIssueInput): string[] {
  const sel = issue.selector || 'o elemento indicado';
  const id = issue.ruleId.toLowerCase();

  if (id.includes('contrast') || id.includes('color-only') || id.includes('link-color')) {
    return [
      `Localize ${sel} na página e observe o texto/estado em luz normal.`,
      'Ative o simulador "Acromatopsia" (escala de cinza) ou reduza o brilho da tela.',
      'Confirme se a leitura ou o estado (erro/aba ativa/link) continua claro sem depender só de cor.',
    ];
  }
  if (id.includes('hover-only')) {
    return [
      `Passe o mouse sobre ${sel} e note o menu ou conteúdo que aparece.`,
      'Afaste o mouse e navegue até o mesmo controle usando apenas Tab e Enter.',
      'Verifique se o conteúdo oculto também aparece no foco de teclado.',
    ];
  }
  if (id.includes('img-alt') || id.includes('svg')) {
    return [
      `Clique em "⌖" para destacar ${sel} e identifique se a imagem é informativa ou decorativa.`,
      'Ative o Narrador/NVDA ou confira a aba "Leitor" do painel.',
      'Confirme se o leitor anuncia o significado correto (ou ignora, se decorativa).',
    ];
  }
  if (
    id.includes('tabindex') ||
    id.includes('focus') ||
    id.includes('keyboard') ||
    id.includes('row-no-keyboard')
  ) {
    return [
      'Clique no topo da página e pressione Tab repetidamente até se aproximar de ' + sel + '.',
      'Observe se o contorno de foco fica visível e se o controle responde a Enter/Espaço.',
      'Confirme que o foco segue a ordem visual e não fica preso nem encoberto.',
    ];
  }
  if (
    id.includes('label') ||
    id.includes('maxlength') ||
    id.includes('input') ||
    id.includes('form') ||
    id.includes('readonly') ||
    id.includes('reset')
  ) {
    return [
      `Clique no rótulo (texto acima/ao lado) de ${sel} e confira se o campo recebe foco.`,
      'Tente preencher um valor real (com pontuação, espaços ou nome completo) e enviar vazio.',
      'Verifique se o leitor de tela anuncia o rótulo, o tipo e eventuais mensagens de erro.',
    ];
  }
  if (id.includes('lang')) {
    return [
      'Abra o DevTools (F12 → Elements) e inspecione a tag <html lang="...">.',
      'Compare o idioma declarado com o texto principal visível na página.',
      'Com um leitor de tela ativo, confirme se a pronúncia corresponde ao idioma do texto.',
    ];
  }
  if (
    id.includes('repeated-button') ||
    id.includes('button-name') ||
    id.includes('link-name') ||
    id.includes('generic-text')
  ) {
    return [
      `Navegue por Tab até ${sel} e confira o texto lido pelo painel na aba "Leitor".`,
      'Imagine ouvir apenas esse rótulo fora do contexto visual da linha ou cartão.',
      'Confirme se é possível saber exatamente qual ação e sobre qual item ela atua.',
    ];
  }
  if (issue.category === 'plain-language') {
    return [
      `Leia o trecho em ${sel} em voz alta uma única vez.`,
      'Peça a alguém fora da área técnica para explicar o que deve fazer.',
      'Confirme se há jargões, siglas sem expansão ou frases longas demais.',
    ];
  }
  return [
    `Clique em "Destacar" no card para rolar até ${sel}.`,
    `Verifique o comportamento esperado do critério ${issue.wcagCriterion} usando mouse e teclado.`,
    `Confirme se a falha "${issue.title}" se repete antes e depois da correção sugerida.`,
  ];
}
