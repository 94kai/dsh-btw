import { describe, expect, it } from 'vitest'
import { parseRequest } from '../src/shared'
import { SideJobs } from '../src/server/jobs'
import { zh, en, ja, es, fr, de, ru, pt, LOCALE_DICTIONARIES, translate, normalizeLocale, type BtwLocale } from '../src/locales'
import { readFileSync } from 'node:fs'

const readFixture = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')

it('请求保留界面语言，兼容未传语言的旧客户端', () => {
  expect(parseRequest('{"id":"request01","question":"你好","locale":"en"}')).toMatchObject({ locale: 'en' })
  expect(parseRequest('{"id":"request01","question":"你好"}')).toMatchObject({ locale: 'zh' })
})

it('英文界面的空回答与重复提交提示使用英文', async () => {
  const jobs = new SideJobs(async () => ({ result: Promise.resolve({ stopReason: 'completed', output: [] }), dispose: async () => {} }))
  expect((await jobs.ask('session', 'request01', '你好', undefined, undefined, 'en')).text).toBe('The model returned no text.')
  expect((await jobs.ask('session', 'request01', '你好', undefined, undefined, 'en')).text).toBe('This side question was already submitted or closed.')
})

it('英文界面不会改写中文模型回答', async () => {
  const jobs = new SideJobs(async () => ({ result: Promise.resolve({ stopReason: 'completed', output: [{ type: 'text', text: '原始回答' }] }), dispose: async () => {} }))
  expect((await jobs.ask('session', 'request02', '你好', undefined, undefined, 'en')).text).toBe('原始回答')
})

describe('全量 8 门官方语言支持与一致性断言', () => {
  const allLocales: Record<BtwLocale, Record<string, string>> = {
    zh,
    en,
    ja,
    es,
    fr,
    de,
    ru,
    pt,
  }

  const expectedKeyCount = 107
  const zhKeys = Object.keys(zh).sort()

  it(`中文基线字典恰好包含 ${expectedKeyCount} 个键`, () => {
    expect(zhKeys).toHaveLength(expectedKeyCount)
  })

  it('LOCALE_DICTIONARIES 常量导出并精确覆盖全部 8 门语言', () => {
    const dictKeys = Object.keys(LOCALE_DICTIONARIES).sort()
    expect(dictKeys).toEqual(['de', 'en', 'es', 'fr', 'ja', 'pt', 'ru', 'zh'])
  })

  it('客户端 apply 注册哨兵：源码必须直接注册 LOCALE_DICTIONARIES，杜绝两语回退', () => {
    expect(readFixture('src/client/index.tsx')).toContain('ctx.locale.register(NS, LOCALE_DICTIONARIES)')
  })

  it('所有 8 门语言具有完全相同的键集合，零遗漏、零多余', () => {
    for (const [lang, dict] of Object.entries(allLocales)) {
      const keys = Object.keys(dict).sort()
      expect(keys, `语言 ${lang} 键集合必须与 zh 完全一致`).toEqual(zhKeys)
    }
  })

  it('各语言 locale.id 正确自指向', () => {
    for (const [lang, dict] of Object.entries(allLocales)) {
      expect(dict['locale.id']).toBe(lang)
    }
  })

  it('追问、贴回和历史边界提示在每种语言中都有文案', () => {
    const keys = [
      'action.followUp', 'action.insertAnswer', 'action.insertedAnswer', 'bubble.followUpPlaceholder',
      'error.insertAnswer', 'error.composerMode', 'error.followUpCleanup', 'error.threadCapacity', 'agent.historyHeading', 'agent.currentQuestion',
      'error.threadUnavailable', 'transcript.question', 'transcript.answer', 'transcript.title',
      'action.retryStop', 'error.stop', 'status.followUpStopped', 'status.preparingFollowUp', 'status.stopping',
    ] as const
    for (const [lang, dict] of Object.entries(allLocales)) {
      for (const key of keys) expect(dict[key], `${lang}: ${key}`).toMatch(/\S/)
      expect(dict['error.threadCapacity']).toContain('/btw')
      expect(dict['error.threadUnavailable']).toContain('/btw')
      expect(dict['agent.historyHeading']).toContain('JSON')
      expect(dict['agent.currentQuestion']).toMatch(/[:：]$/)
      expect(dict['transcript.question']).not.toEqual(dict['transcript.answer'])
      expect(dict['transcript.title'], lang).toContain('BTW')
      expect(dict['transcript.title'], lang).not.toMatch(/[\d{}]/)
    }
  })

  it('所有语言将默认回答风格、固定旁问规则和工具权限分别定义', () => {
    for (const [lang, dict] of Object.entries(allLocales)) {
      expect(dict['agent.promptPrefix'], lang).toContain('Markdown')
      expect(dict['agent.promptPrefix'], lang).toContain('<tool_call>')
      expect(dict['agent.promptPrefix'], lang).not.toContain('send_message')
      expect(dict['agent.bubblePolicy'], lang).toContain('send_message')
      expect(dict['agent.bubblePolicy'], lang).toContain(dict['action.insertAnswer'])
      expect(dict['agent.toolsAllowed'], lang).toContain('{tools}')
      expect(dict['agent.toolsDenied'], lang).toMatch(/\S/)
      expect(dict['agent.toolsDenied'], lang).not.toContain('{tools}')
      expect(dict['settings.allowedToolsHint'], lang).toContain('send_message')
      expect(dict['settings.promptHint'], lang).toMatch(/\S/)
      expect(dict['agent.replyHint'], lang).toBeUndefined()
      expect(dict['agent.privateContinuation'], lang).toBeUndefined()
    }
    expect(zh['agent.bubblePolicy']).toContain('任何情况下都不得调用 send_message')
    expect(en['agent.bubblePolicy']).toContain('Never call send_message')
    expect(zh['agent.currentQuestion']).toBe('当前用户的旁问：')
    expect(en['agent.currentQuestion']).toBe('Current side question from the user:')
  })

  it('中英文按钮和草稿状态使用约定的文案', () => {
    expect([zh['action.insertAnswer'], zh['action.insertedAnswer']]).toEqual(['贴到主会话', '已贴到草稿'])
    expect([en['action.insertAnswer'], en['action.insertedAnswer']]).toEqual(['Paste thread into main chat', 'Pasted into draft'])
  })

  it('参数插值占位符在所有语言中均正确保留', () => {
    for (const lang of Object.keys(allLocales) as BtwLocale[]) {
      const t = translate(lang)
      expect(t('settings.invalidTools', { max: 120 })).toContain('120')
      expect(t('agent.toolsAllowed', { tools: 'pele_draw' })).toContain('pele_draw')
      expect(t('agent.toolsAllowed', { tools: 'pele_draw' })).not.toContain('{tools}')
      expect(t('error.stop', { detail: 'network-timeout' })).toContain('network-timeout')
      expect(t('error.followUpCleanup', { detail: 'cleanup-timeout' })).toContain('cleanup-timeout')
    }
  })

  it('normalizeLocale 能正确识别 8 种语言及其区域前缀，未知回退到 en', () => {
    expect(normalizeLocale(undefined)).toBe('zh')
    expect(normalizeLocale(null)).toBe('zh')
    expect(normalizeLocale('zh')).toBe('zh')
    expect(normalizeLocale('zh-CN')).toBe('zh')
    expect(normalizeLocale('en')).toBe('en')
    expect(normalizeLocale('en-US')).toBe('en')
    expect(normalizeLocale('ja')).toBe('ja')
    expect(normalizeLocale('ja-JP')).toBe('ja')
    expect(normalizeLocale('es')).toBe('es')
    expect(normalizeLocale('es-ES')).toBe('es')
    expect(normalizeLocale('fr')).toBe('fr')
    expect(normalizeLocale('fr-FR')).toBe('fr')
    expect(normalizeLocale('de')).toBe('de')
    expect(normalizeLocale('de-DE')).toBe('de')
    expect(normalizeLocale('ru')).toBe('ru')
    expect(normalizeLocale('ru-RU')).toBe('ru')
    expect(normalizeLocale('pt')).toBe('pt')
    expect(normalizeLocale('pt-BR')).toBe('pt')
    expect(normalizeLocale('ko')).toBe('en')
    expect(normalizeLocale('it')).toBe('en')
  })

  it('8 份插件元数据与 README 的问答标题和贴回文案一致', () => {
    const langs: BtwLocale[] = ['zh', 'en', 'ja', 'es', 'fr', 'de', 'ru', 'pt']
    for (const lang of langs) {
      const data = JSON.parse(readFixture(`locale/${lang}.json`))
      expect(data.meta).toBeDefined()
      expect(data.meta.title).toBe('BTW')
      expect(typeof data.meta.description).toBe('string')
      expect(data.meta.description).toContain(allLocales[lang]['action.insertAnswer'])
      const expectedDetail = lang === 'zh' ? 'README.zh-CN.md' : `README.${lang}.md`
      expect(data.meta.detail).toBe(expectedDetail)
      const readme = readFixture(expectedDetail)
      expect(readme).toContain(allLocales[lang]['agent.currentQuestion'])
      expect(readme).toContain(allLocales[lang]['action.insertAnswer'])
      if (lang === 'zh') expect(readFixture('README.md')).toBe(readme)
    }
  })
})
