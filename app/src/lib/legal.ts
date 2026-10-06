/** Versão dos textos legais aceitos no cadastro. Mude ao alterar os textos (e peça novo aceite). */
export const CONSENT_VERSION = '2026-10-v1';

// MODELOS: revise com um advogado antes de publicar nas lojas.
export const TERMS: { title: string; body: string }[] = [
  { title: '1. O que é o serviço', body: 'O Transporte Escolar conecta responsáveis e motoristas de van escolar para acompanhamento do trajeto, aviso de ausências e organização da rota. O app não presta o serviço de transporte nem intermedeia pagamentos.' },
  { title: '2. Cadastro e responsabilidades', body: 'Você deve informar dados verdadeiros e manter sua senha em sigilo. Responsáveis declaram ter autoridade legal sobre os alunos cadastrados. Motoristas declaram ter autorização para exercer a atividade.' },
  { title: '3. Uso adequado', body: 'É proibido usar o app para fins ilícitos, acessar dados de terceiros sem autorização ou interferir no funcionamento do serviço. Informações de localização devem ser usadas somente para o acompanhamento do transporte.' },
  { title: '4. Limitações', body: 'Previsões de chegada dependem de GPS, conexão e trânsito e podem variar. O app é uma ferramenta de apoio e não substitui a comunicação direta entre responsável e motorista em situações de urgência.' },
  { title: '5. Encerramento', body: 'Você pode excluir sua conta a qualquer momento em Configurações. Seus dados são então apagados conforme a Política de Privacidade.' },
];

export const PRIVACY: { title: string; body: string }[] = [
  { title: 'Quais dados coletamos', body: 'Responsáveis: nome, telefone, e-mail, nome e endereço do aluno, escola, horários e rotina. Motoristas: nome, telefone, e-mail, dados da van e localização durante as viagens.' },
  { title: 'Para que usamos', body: 'Exclusivamente para operar o serviço: calcular rotas, mostrar a posição da van aos responsáveis do aluno e enviar avisos (embarque, chegada, ausências).' },
  { title: 'Localização', body: 'A localização da van só é coletada durante uma viagem em andamento e é apagada ao finalizá-la (ou automaticamente após 6 horas). Responsáveis veem a van apenas enquanto a viagem do filho está em andamento.' },
  { title: 'Quem vê seus dados', body: 'O motorista vê dados dos alunos da própria van (nome, endereço, escola, presença do dia e contato do responsável). Quando o responsável pede para entrar na van, o motorista vê esses mesmos dados antes de aceitar. Responsáveis veem apenas os próprios alunos. Não vendemos nem compartilhamos dados com terceiros para publicidade. Usamos provedores de infraestrutura (hospedagem, mapas e envio de notificações) como operadores.' },
  { title: 'Seus direitos (LGPD)', body: 'Você pode acessar, corrigir e excluir seus dados. A exclusão da conta em Configurações apaga seus dados, incluindo alunos e histórico. Dúvidas ou solicitações: use o contato informado na loja de aplicativos.' },
  { title: 'Crianças e adolescentes', body: 'Dados de menores são tratados com base no consentimento do responsável legal, que é quem cadastra o aluno, e apenas para a finalidade de transporte escolar.' },
  { title: 'Segurança', body: 'Os dados são protegidos por controle de acesso por usuário no banco, conexão criptografada e registro mínimo de falhas do aplicativo.' },
];
