import { createProject, makeEdge } from '../store/factories'
import type { Project } from '../types'

/** Начальные данные: CRM Platform с этапами проектирования, разработки, тестирования и запуска. */
export function buildSeedProjects(): Project[] {
  const projects = [
    createProject({
      id: 'crm',
      name: 'CRM Platform',
      tone: 'violet',
      status: 'active',
      statusTitle: 'В разработке',
      checkpoint: { title: 'Дедлайн MVP', dueDate: '2026-12-20' },
      stages: [
        {
          title: 'Проектирование',
          status: 'done',
          progress: 100,
          startDate: '2026-09-01',
          dueDate: '2026-10-15',
          assignee: 'Елена Смирнова',
          description: 'Исследование процессов, модель данных и макеты основных экранов.',
          result: 'Утверждённые макеты и архитектура.',
          tone: 'green',
        },
        {
          title: 'Разработка',
          status: 'in_progress',
          progress: 60,
          startDate: '2026-10-16',
          dueDate: '2026-12-20',
          assignee: 'Алексей Морозов',
          description: 'Основные модули платформы: авторизация, управление клиентами и интеграция платежей.',
          result: 'Готовая beta-версия основных модулей и документация API.',
          tone: 'blue',
          comments: [
            { id: 'crm-t1', text: 'Настроить авторизацию', done: true, createdAt: '2026-11-01T09:00:00.000Z' },
            { id: 'crm-t2', text: 'Создать модели данных', done: true, createdAt: '2026-11-01T09:00:00.000Z' },
            { id: 'crm-t3', text: 'Интеграция платежей', done: false, createdAt: '2026-11-01T09:00:00.000Z' },
            { id: 'crm-t4', text: 'Написать документацию API', done: false, createdAt: '2026-11-01T09:00:00.000Z' },
          ],
        },
        {
          title: 'Тестирование',
          status: 'planned',
          progress: 0,
          startDate: '2026-12-21',
          dueDate: '2027-01-20',
          assignee: 'Мария Ким',
          description: 'Интеграционные тесты, нагрузка и пользовательское тестирование.',
          result: 'Отчёт о тестировании и список закрытых дефектов.',
          tone: 'gray',
        },
        {
          title: 'Тесты пройдены?',
          kind: 'decision',
          status: 'planned',
          progress: 0,
          tone: 'orange',
          description: 'Если нет, команда возвращается к разработке.',
        },
        {
          title: 'Запуск',
          status: 'planned',
          progress: 0,
          startDate: '2027-01-25',
          dueDate: '2027-02-01',
          assignee: 'Алексей Морозов',
          description: 'Перенос данных, обучение команды и публикация продукта.',
          result: 'Платформа доступна пользователям.',
          tone: 'violet',
        },
      ],
      documents: [
        {
          id: 'crm-d1',
          title: 'Техническое задание',
          url: 'https://example.com/crm/spec',
          addedAt: '2026-09-02T09:00:00.000Z',
        },
      ],
    }),
    createProject({
      id: 'mobile',
      name: 'Mobile Banking',
      tone: 'green',
      status: 'paused',
      statusTitle: 'На паузе',
      stages: [
        {
          title: 'Исследование',
          status: 'done',
          progress: 100,
          startDate: '2026-07-01',
          dueDate: '2026-08-01',
          tone: 'green',
          assignee: 'Наталья Белова',
        },
        {
          title: 'Дизайн',
          status: 'in_progress',
          progress: 30,
          startDate: '2026-08-02',
          dueDate: '2026-10-30',
          tone: 'blue',
          assignee: 'Наталья Белова',
          comments: [{ id: 'mob-t1', text: 'Макеты экрана входа', done: true, createdAt: '2026-11-01T09:00:00.000Z' }, { id: 'mob-t2', text: 'Прототип переводов', done: false, createdAt: '2026-11-01T09:00:00.000Z' }],
        },
        {
          title: 'Разработка',
          status: 'planned',
          progress: 0,
          startDate: '2026-11-01',
          dueDate: '2027-03-01',
          tone: 'gray',
          assignee: 'Алексей Морозов',
        },
      ],
    }),
    createProject({
      id: 'migration',
      name: 'Data Migration',
      tone: 'orange',
      status: 'active',
      statusTitle: 'Миграция',
      stages: [
        {
          title: 'Аудит данных',
          status: 'done',
          progress: 100,
          startDate: '2026-06-01',
          dueDate: '2026-07-10',
          tone: 'green',
          assignee: 'Илья Соколов',
        },
        {
          title: 'Перенос',
          status: 'blocked',
          progress: 45,
          startDate: '2026-11-15',
          dueDate: '2026-12-10',
          tone: 'red',
          assignee: 'Илья Соколов',
          description: 'Ожидаем доступ к старой базе от подрядчика.',
          comments: [{ id: 'mig-t1', text: 'Выгрузить справочники', done: true, createdAt: '2026-11-01T09:00:00.000Z' }, { id: 'mig-t2', text: 'Проверить дубликаты клиентов', done: false, createdAt: '2026-11-01T09:00:00.000Z' }],
        },
      ],
    }),
  ]

  // Ветвление: после проверки тестов — «Да» к запуску, «Нет» — обратно к разработке.
  const crm = projects[0]

  const note = (nodeId: string, text: string, done: boolean, createdAt: string) => {
    const node = crm.nodes.find((item) => item.id === nodeId)
    if (node) node.data.comments = [...node.data.comments, { id: `${nodeId}-${createdAt}`, text, done, createdAt }]
  }
  note('crm-s1', 'Согласовать с заказчиком формат отчётов', false, '2026-11-20T10:00:00.000Z')
  note('crm-s3', 'Проверить оплату на тестовом шлюзе', false, '2026-11-22T14:30:00.000Z')
  note('crm-s0', 'Утвердить макеты экранов', true, '2026-10-10T09:15:00.000Z')
  crm.edges = crm.edges.map((edge) => {
    if (edge.source === 'crm-s3' && edge.target === 'crm-s4') return { ...edge, label: 'Да' }
    return edge
  })
  crm.edges.push({ ...makeEdge('crm-s3', 'crm-s1', true), label: 'Нет' })


  return projects
}
