import {
  SusSurveyResponse,
  UserTestingObservation,
  UserTestingProfileId,
  UserTestingProtocol,
  UserTestingSessionSummary,
  UserTestingTask,
} from '../types/audit';
import { summarizeSusAndSeq, SUS_QUESTIONS_PT_BR } from './sus-seq-calculator';

const ALL_PROFILES: ReadonlyArray<UserTestingProfileId> = [
  'screen-reader-nvda-jaws',
  'screen-reader-voiceover-talkback',
  'keyboard-only-motor',
  'low-vision-magnifier',
  'voice-control',
  'cognitive-plain-language',
];

const TASK_TEMPLATES: Readonly<Record<UserTestingProfileId, Omit<UserTestingTask, 'id'>>> = {
  'screen-reader-nvda-jaws': {
    profileId: 'screen-reader-nvda-jaws',
    profileLabel: 'Pessoa cega usuária de leitor de tela desktop',
    assistiveTech: 'NVDA (Windows) ou JAWS + Chrome/Edge',
    title: 'Navegação estrutural, formulários e anúncios dinâmicos',
    steps: [
      'Abrir a página inicial e listar cabeçalhos (tecla H ou Insert+F7) e landmarks (tecla D).',
      'Acionar o link "Ir para o conteúdo principal" e verificar se o foco salta além do menu.',
      'Preencher e enviar um formulário provocando propositalmente erro de validação e confirmar anúncio automático.',
      'Abrir um modal ou menu expansível, navegar internamente e fechar com Esc.',
    ],
    successCriteria: [
      'Hierarquia H1–H3 reflete a estrutura real da página sem títulos vazios.',
      'Erros de formulário e notificações são anunciados sem perda de contexto.',
      'Foco entra no modal ao abrir e retorna ao gatilho ao fechar.',
    ],
    wcagFocus: ['1.3.1', '2.4.1', '2.4.3', '3.3.1', '4.1.2', '4.1.3'],
  },
  'screen-reader-voiceover-talkback': {
    profileId: 'screen-reader-voiceover-talkback',
    profileLabel: 'Pessoa usuária de leitor de tela móvel',
    assistiveTech: 'VoiceOver (iOS) ou TalkBack (Android)',
    title: 'Navegação por deslize e alvos de toque em dispositivo móvel',
    steps: [
      'Percorrer os principais fluxos da tela usando apenas gestos de deslize para a direita/esquerda.',
      'Testar seletores, abas e botões próximos entre si para avaliar áreas de toque.',
      'Alternar orientação retrato e paisagem verificando continuidade da leitura.',
    ],
    successCriteria: [
      'Ordem de deslize acompanha a leitura visual sem pular elementos nem prender em carrosséis.',
      'Controles possuem rótulo claro e área suficiente para toque confortável.',
    ],
    wcagFocus: ['1.3.2', '1.3.4', '2.5.8', '4.1.2'],
  },
  'keyboard-only-motor': {
    profileId: 'keyboard-only-motor',
    profileLabel: 'Pessoa com deficiência motora / uso exclusivo de teclado',
    assistiveTech: 'Teclado físico, teclado adaptado ou acionador (switch)',
    title: 'Conclusão integral de jornada sem mouse',
    steps: [
      'Completar o fluxo principal usando somente Tab, Shift+Tab, Enter, Espaço e setas.',
      'Observar continuamente onde está o anel de foco visual ao rolar a página.',
      'Testar ações que normalmente usam hover ou arrastar-e-soltar.',
    ],
    successCriteria: [
      'Todas as ações são executáveis via teclado sem armadilhas de foco.',
      'O elemento focado nunca fica encoberto por barras fixas ou banners de cookies.',
    ],
    wcagFocus: ['2.1.1', '2.1.2', '2.4.7', '2.4.11', '2.5.7'],
  },
  'low-vision-magnifier': {
    profileId: 'low-vision-magnifier',
    profileLabel: 'Pessoa com baixa visão',
    assistiveTech: 'Zoom do navegador 200%/400%, Lupa do SO e Alto Contraste (Forced Colors)',
    title: 'Refluxo, ampliação e alto contraste do sistema',
    steps: [
      'Aplicar zoom de 200% e 400% (ou viewport de 320px) durante o fluxo principal.',
      'Ativar Modo de Alto Contraste do Windows (Forced Colors) e verificar bordas, ícones e foco.',
      'Aplicar espaçamento de texto ampliado (1.4.12) e verificar cortes ou sobreposições.',
    ],
    successCriteria: [
      'Nenhuma rolagem horizontal bidimensional surge em 400% de zoom.',
      'Bordas de campos, botões e anel de foco permanecem visíveis no modo Forced Colors.',
    ],
    wcagFocus: ['1.4.3', '1.4.4', '1.4.10', '1.4.11', '1.4.12'],
  },
  'voice-control': {
    profileId: 'voice-control',
    profileLabel: 'Pessoa usuária de controle por voz',
    assistiveTech: 'Voice Control (macOS/iOS) ou Voice Access (Windows)',
    title: 'Ativação por comando falado usando rótulos visíveis',
    steps: [
      'Dizer "Click <texto visível>" para botões, links e campos principais.',
      'Verificar se números de sobreposição aparecem em todos os controles customizados.',
    ],
    successCriteria: [
      'O nome acessível começa com ou contém exatamente o rótulo visível na tela (2.5.3).',
      'Atalhos de tecla única não disparam comandos acidentais durante ditado.',
    ],
    wcagFocus: ['2.1.4', '2.5.3', '4.1.2'],
  },
  'cognitive-plain-language': {
    profileId: 'cognitive-plain-language',
    profileLabel: 'Pessoa com deficiência intelectual, dislexia ou TDAH',
    assistiveTech: 'Modo leitura, simplificação visual e redução de movimento',
    title: 'Compreensão de instruções, erros e autenticação',
    steps: [
      'Ler as instruções principais e mensagens de erro verificando clareza e ausência de jargões.',
      'Executar login/cadastro testando colar senha (paste) e reaproveitamento de dados já digitados.',
      'Observar se animações ou contadores de tempo causam distração ou pressa excessiva.',
    ],
    successCriteria: [
      'Instruções não dependem apenas de cor, forma ou posição ("botão verde à direita").',
      'Autenticação permite colar senhas/gerenciador e oferece sugestões claras em caso de erro.',
    ],
    wcagFocus: ['1.3.3', '2.2.1', '3.1.5', '3.3.3', '3.3.7', '3.3.8'],
  },
};

/**
 * Gera um protocolo estruturado de testes com usuários reais com deficiência, complementando
 * a auditoria automatizada (que cobre tipicamente ~30%–40% das barreiras reais de uso).
 */
export function createUserTestingProtocol(
  productName: string,
  targetUrl: string,
  profiles: UserTestingProfileId[] = [...ALL_PROFILES],
): UserTestingProtocol {
  const uniqueProfiles = Array.from(new Set(profiles));
  const tasks: UserTestingTask[] = uniqueProfiles.map((profileId, idx) => ({
    id: `ut-task-${idx + 1}`,
    ...TASK_TEMPLATES[profileId],
  }));

  return {
    productName,
    targetUrl,
    createdAtIso: new Date().toISOString(),
    preparationChecklist: [
      'Garantir TCLE (termo de consentimento) acessível e remuneração justa aos participantes.',
      'Permitir que cada pessoa utilize seu próprio leitor de tela, lupa ou configuração habitual.',
      'Preparar massa de dados real (usuário de teste, fluxo completo sem bloqueio de CAPTCHA visual).',
      'Registrar observações por severidade (blocker, major, minor, none) sem interromper ou conduzir o participante.',
    ],
    tasks,
  };
}

/**
 * Formata o protocolo de testes com usuários reais em Markdown pronto para uso em sessões de pesquisa.
 */
export function formatUserTestingProtocolMarkdown(protocol: UserTestingProtocol): string {
  const lines: string[] = [
    `# Roteiro de Testes de Acessibilidade com Usuários Reais — ${protocol.productName}`,
    '',
    `- **Alvo:** ${protocol.targetUrl}`,
    `- **Gerado em:** ${protocol.createdAtIso}`,
    '',
    '## Preparação da Sessão',
    '',
    ...protocol.preparationChecklist.map((item) => `- [ ] ${item}`),
    '',
    '## Tarefas por Perfil de Tecnologia Assistiva',
    '',
  ];

  for (const task of protocol.tasks) {
    lines.push(`### ${task.id.toUpperCase()}: ${task.profileLabel}`);
    lines.push(`- **Tecnologia Assistiva:** ${task.assistiveTech}`);
    lines.push(`- **Objetivo:** ${task.title}`);
    lines.push(`- **Critérios WCAG foco:** ${task.wcagFocus.join(', ')}`);
    lines.push('- **Passos:**');
    task.steps.forEach((step, idx) => lines.push(`  ${idx + 1}. ${step}`));
    lines.push('- **Critérios de Sucesso:**');
    task.successCriteria.forEach((sc) => lines.push(`  - ${sc}`));
    lines.push(
      '- **SEQ (1 = Muito difícil .. 7 = Muito fácil):** [ ] 1  [ ] 2  [ ] 3  [ ] 4  [ ] 5  [ ] 6  [ ] 7',
    );
    lines.push('');
  }

  lines.push('## Questionário SUS (System Usability Scale — 1 a 5)', '');
  lines.push(
    'Marque de **1 (Discordo totalmente)** a **5 (Concordo totalmente)** ao final da sessão:',
    '',
  );
  SUS_QUESTIONS_PT_BR.forEach((q, idx) => {
    lines.push(`${idx + 1}. ${q} — Nota: \`[   ]\``);
  });
  lines.push('');

  return lines.join('\n');
}

/**
 * Consolida as observações coletadas em sessões com usuários reais calculando taxa de conclusão,
 * bloqueadores por perfil, métricas SUS (0–100) / SEQ (1–7) / tempo médio e principais achados.
 */
export function summarizeUserTestingSession(
  protocolId: string,
  observations: UserTestingObservation[],
  susResponses: SusSurveyResponse[] = [],
): UserTestingSessionSummary {
  const total = observations.length;
  const completedTotal = observations.filter((o) => o.completed).length;
  const blockerCount = observations.filter((o) => o.severity === 'blocker').length;
  const majorCount = observations.filter((o) => o.severity === 'major').length;
  const susSeq = summarizeSusAndSeq(observations, susResponses);

  const byProfile: UserTestingSessionSummary['byProfile'] = {};
  for (const obs of observations) {
    const entry = byProfile[obs.profileId] || {
      total: 0,
      completed: 0,
      completionRate: 0,
      blockers: 0,
    };
    entry.total += 1;
    if (obs.completed) entry.completed += 1;
    if (obs.severity === 'blocker') entry.blockers += 1;
    entry.completionRate = Math.round((entry.completed / entry.total) * 1000) / 1000;
    byProfile[obs.profileId] = entry;
  }

  for (const [profile, entry] of Object.entries(byProfile)) {
    if (
      susSeq.avgDurationSeconds !== undefined &&
      susSeq.durationByProfile[profile] !== undefined
    ) {
      entry.avgDurationSeconds = susSeq.durationByProfile[profile];
    }
    if (susSeq.seqByProfile[profile] !== undefined) {
      entry.avgSeq = susSeq.seqByProfile[profile];
    }
    if (susSeq.susByProfile[profile] !== undefined) {
      entry.avgSus = susSeq.susByProfile[profile];
    }
  }

  const keyFindings = observations
    .filter((o) => o.severity === 'blocker' || o.severity === 'major')
    .sort((a, b) => (a.severity === 'blocker' ? -1 : 1) - (b.severity === 'blocker' ? -1 : 1))
    .map((o) => `[${o.severity.toUpperCase()} · ${o.profileId}] ${o.notes}`);

  return {
    protocolId,
    totalObservations: total,
    completionRate: total > 0 ? Math.round((completedTotal / total) * 1000) / 1000 : 0,
    blockerCount,
    majorCount,
    ...(susSeq.susScoreAverage !== undefined ? { susScoreAverage: susSeq.susScoreAverage } : {}),
    ...(susSeq.susGrade !== undefined ? { susGrade: susSeq.susGrade } : {}),
    ...(susSeq.seqAverage !== undefined ? { seqAverage: susSeq.seqAverage } : {}),
    ...(susSeq.avgDurationSeconds !== undefined
      ? { avgDurationSeconds: susSeq.avgDurationSeconds }
      : {}),
    byProfile,
    keyFindings,
  };
}
