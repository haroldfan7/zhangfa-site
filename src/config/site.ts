export interface NavItem {
  label: string;
  href: string;
}

export interface SiteConfig {
  brandName: string;
  brandSub: string;
  siteTitle: string;
  siteDescription: string;
  availabilityLabel: string;
  homeHeadline: string;
  homeIntro: string;
  realNameMode: boolean;
  realName: string;
  lawFirm: string;
  practiceFocus: string[];
  email: string;
  githubUrl: string;
  enableRss: boolean;
  enableWechat: boolean;
  wechatId: string;
  wechatQrPath: string;
  analytics: {
    enabled: boolean;
    provider: 'cloudflare' | 'none';
    token: string;
  };
  aboutSummary: string;
  disclaimerShort: string;
  disclaimerFull: string;
  footerCopyright: string;
  footerTagline: string;
  navItems: NavItem[];
}

export const siteConfig: SiteConfig = {
  brandName: '章法',
  brandSub: 'ZHANGFA',
  siteTitle: '章法 · 商事律师的实务写作与法律工具',
  siteDescription:
    '专注境内外资本市场、投资并购与常年法律顾问，记录实务中的方法、思考与可复用的法律 SOP 工具。',
  availabilityLabel: '一名商事律师的写作与工具',
  homeHeadline: '让复杂法律工作，\n有章可循。',
  homeIntro:
    '你好，这里是章法。我专注于境内外资本市场、投资并购与常年法律顾问。在这里记录实务中的方法、思考，也分享亲手制作的法律工具。',
  realNameMode: false,
  realName: '',
  lawFirm: '',
  practiceFocus: ['境内资本市场', '境外资本市场', '投资并购', '常年法律顾问'],
  email: 'hello@zhangfa.example',
  githubUrl: 'https://github.com/haroldfan7/zhangfa-site',
  enableRss: true,
  enableWechat: false,
  wechatId: '',
  wechatQrPath: '',
  analytics: {
    enabled: false,
    provider: 'none',
    token: '',
  },
  aboutSummary:
    '这不是律所官网，而是一份持续更新的个人工作档案。所有工具均从真实实务中抽象而来，不含客户信息。',
  disclaimerShort: '专业分享不构成正式法律意见。',
  disclaimerFull:
    '本站所载文章、SOP 流程及工具仅供法律同行交流学习与实务参考，不构成任何正式法律意见或律师-客户委托关系。资本市场及商事监管规则更新频繁，具体项目请务必结合最新生效规则及专业律师专项意见执行。',
  footerCopyright: '© 2026 章法',
  footerTagline: '写作、工具与长期主义',
  navItems: [
    { label: '文章', href: '/notes' },
    { label: '工具', href: '/tools' },
    { label: '关于', href: '/about' },
  ],
};
