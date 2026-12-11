export const initialCategories = ['AI 工具', '设计', '开发', '办公', '娱乐'] as const
export const categoryIcons = {
  folder: '文件夹', sparkles: 'AI 工具', palette: '设计', code: '开发', briefcase: '办公', gamepad: '娱乐',
  users: '团队', messages: '沟通', mail: '邮件', video: '会议', calendar: '日程', tasks: '任务',
  book: '知识库', graduation: '培训', file: '文档', sheet: '表格', archive: '归档', newspaper: '资讯',
  chart: '数据', dashboard: '看板', target: '目标', wallet: '财务', cart: '采购', megaphone: '公告',
  cloud: '云服务', database: '数据库', server: '服务器', shield: '安全', network: '网络', terminal: '终端',
  image: '图片', music: '音乐', globe: '网站', tools: '工具', star: '常用', rocket: '项目',
} as const
export type CategoryIcon = keyof typeof categoryIcons
export type Category = { id: number, name: string, icon: CategoryIcon }
export type Site = { id: number, name: string, url: string, categoryId: number, tags: string[], icon: string | null }
export type Directory = { revision: number, categories: Category[], sites: Site[] }
export type Admin = { ip: string, note: string }
export type Catalog = Directory & { ip: string, isAdmin: boolean, admins?: Admin[] }
export type Backup = Omit<Directory, 'revision'> & {
  format: 'navhub', version: 1, exportedAt: string, admins: Admin[]
}
export const backupLimitMB = 64
export type Save = (path: string, method: 'POST' | 'PUT' | 'DELETE', data?: unknown) => Promise<Catalog>

export const defaults: [string, string, typeof initialCategories[number], string, string[]][] = [
  ['Google', 'www.google.com', '办公', 'google-icon', ['搜索', '资料']],
  ['GitHub', 'github.com', '开发', 'github-icon', ['代码托管', '开源']],
  ['ChatGPT', 'chatgpt.com', 'AI 工具', 'openai-icon', ['对话', '写作']],
  ['Figma', 'www.figma.com', '设计', 'figma', ['UI设计', '协作']],
  ['Notion', 'www.notion.com', '办公', 'notion-icon', ['笔记', '知识库']],
  ['YouTube', 'www.youtube.com', '娱乐', 'youtube-icon', ['视频', '音乐']],
  ['哔哩哔哩', 'www.bilibili.com', '娱乐', 'bilibili', ['视频', '动漫']],
  ['掘金', 'juejin.cn', '开发', 'juejin', ['社区', '技术文章']],
  ['Dribbble', 'dribbble.com', '设计', 'dribbble-icon', ['灵感', 'UI设计']],
  ['Gmail', 'mail.google.com', '办公', 'google-gmail-2020', ['邮箱', '通讯']],
  ['Spotify', 'open.spotify.com', '娱乐', 'spotify-icon', ['音乐', '播客']],
  ['X', 'x.com', '娱乐', 'x', ['社交', '资讯']],
  ['Claude', 'claude.ai', 'AI 工具', 'claude-icon', ['写作', '编程']],
  ['Gemini', 'gemini.google.com', 'AI 工具', 'google-gemini-icon', ['对话', '多模态']],
  ['DeepSeek', 'chat.deepseek.com', 'AI 工具', 'deepseek-icon', ['推理', '编程']],
  ['Perplexity', 'www.perplexity.ai', 'AI 工具', 'perplexity-icon', ['搜索', '研究']],
  ['Pinterest', 'www.pinterest.com', '设计', 'pinterest', ['灵感', '图片']],
  ['Unsplash', 'unsplash.com', '设计', 'unsplash', ['摄影', '素材']],
  ['Vercel', 'vercel.com', '开发', 'vercel-icon', ['部署', '托管']],
  ['Stack Overflow', 'stackoverflow.com', '开发', 'stackoverflow-icon', ['问答', '技术社区']],
  ['CodePen', 'codepen.io', '开发', 'codepen-icon', ['前端', '在线编辑']],
  ['Google Drive', 'drive.google.com', '办公', 'google-drive-2020', ['云盘', '文件共享']],
  ['Slack', 'slack.com', '办公', 'slack-icon', ['团队', '沟通']],
  ['Discord', 'discord.com', '娱乐', 'discord-icon', ['社区', '语音']],
]

export function normalizeUrl(value: string) {
  const input = value.trim()
  if (!input || /\s/.test(input)) return null
  try {
    const url = new URL(/^[a-z][\w+.-]*:/i.test(input) && !/^[\w.-]+:\d+([/?#]|$)/.test(input)
      ? input : 'https://' + input)
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null
    if (!/^https?:\/\//i.test(input) && !url.hostname.includes('.') && url.hostname !== 'localhost' && !url.hostname.startsWith('[')) return null
    return url.href
  } catch {
    return null
  }
}
