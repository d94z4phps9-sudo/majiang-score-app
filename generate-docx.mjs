// 生成会议纪要 Word 文档
import { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, HeadingLevel, AlignmentType, WidthType, BorderStyle, ShadingType } from 'docx';
import { writeFileSync } from 'fs';

const doc = new Document({
  styles: {
    default: {
      heading1: { run: { size: 32, bold: true, color: '1a1a1a' } },
      heading2: { run: { size: 26, bold: true, color: '2d2d2d' } },
    },
  },
  sections: [{
    children: [
      // 标题
      new Paragraph({
        text: '会议纪要',
        heading: HeadingLevel.TITLE,
        alignment: AlignmentType.CENTER,
        spacing: { after: 200 },
      }),
      new Paragraph({
        text: '中新广州知识城发展规划馆 · 金峰业务讨论 & 大赛项目启动',
        heading: HeadingLevel.HEADING_2,
        alignment: AlignmentType.CENTER,
        spacing: { after: 400 },
      }),

      // 基本信息表
      new Paragraph({ text: '一、基本信息', heading: HeadingLevel.HEADING_1, spacing: { before: 400, after: 200 } }),
      ...createInfoTable(),

      // 会议背景
      new Paragraph({ text: '二、会议背景', heading: HeadingLevel.HEADING_1, spacing: { before: 400, after: 200 } }),
      new Paragraph({
        spacing: { after: 200 },
        children: [
          new TextRun({ text: '领导在中新广州知识城发展规划馆现场，与周洋涛就两项工作进行沟通：', size: 22 }),
          new TextRun({ text: '(1) 金峰业务学习进度检查；(2) 紧急启动大赛系统 UI/UX 重新设计开发项目。', size: 22, bold: true }),
          new TextRun({ text: ' 会议时间约为2026年6月5日下午。', size: 22 }),
        ],
      }),

      // 讨论内容
      new Paragraph({ text: '三、讨论内容与决策', heading: HeadingLevel.HEADING_1, spacing: { before: 400, after: 200 } }),

      // 议题1
      new Paragraph({ text: '议题 1：金峰业务了解情况检查', heading: HeadingLevel.HEADING_2, spacing: { before: 300, after: 100 } }),
      new Paragraph({
        spacing: { after: 100 },
        children: [
          new TextRun({ text: '讨论：', size: 22, bold: true }),
          new TextRun({ text: '领导询问对金峰业务方向、性能办组长机制、项目情况的了解程度。周洋涛表示主要通过平台运行机制了解，尚未完整看过项目材料（约800MB硬盘内容），仅浏览了使用手册。', size: 22 }),
        ],
      }),
      new Paragraph({
        spacing: { after: 100 },
        children: [
          new TextRun({ text: '决定：', size: 22, bold: true }),
          new TextRun({ text: '虽然目前"事情没有定义、很混乱"，但这件工作必须推进。领导要求尽快全面掌握项目情况，找施越同学获取完整材料。', size: 22 }),
        ],
      }),
      new Paragraph({
        spacing: { after: 100 },
        children: [
          new TextRun({ text: '领导原话：', size: 22, bold: true, color: 'c0392b' }),
          new TextRun({ text: '"虽然他们现在很混乱，事情没有定义，但是这个事情还是得做的。"', size: 22, italics: true, color: '555555' }),
        ],
      }),

      // 议题2
      new Paragraph({ text: '议题 2：大赛系统项目紧急启动', heading: HeadingLevel.HEADING_2, spacing: { before: 300, after: 100 } }),
      new Paragraph({
        spacing: { after: 100 },
        children: [
          new TextRun({ text: '讨论：', size: 22, bold: true }),
          new TextRun({ text: '领导宣布即将启动大赛项目，包含报名系统、作品提交系统、PK评审系统。已有现成的底层代码（之前给别的团队开发过），功能不需要改动，但需要全新的 UI 设计和 UX 设计开发，交互逻辑可能需要调整。对接人为梅祖（前阿里 P 级技术组，面试时见过）。参考站点为"大数据挑战赛"官网。', size: 22 }),
        ],
      }),
      new Paragraph({
        spacing: { after: 100 },
        children: [
          new TextRun({ text: '决定：', size: 22, bold: true }),
          new TextRun({ text: '(1) 领导建议重新设计 UI，不照搬旧版——"按照咱的想法和业务需求做一套整体的"；(2) 底层代码不变，着重 UI 和交互层面的重构；(3) 截止时间：7月之前完成部署上线。', size: 22 }),
        ],
      }),
      new Paragraph({
        spacing: { after: 100 },
        children: [
          new TextRun({ text: '领导原话：', size: 22, bold: true, color: 'c0392b' }),
          new TextRun({ text: '"如果你想偷懒的话，我们就可以按照它之前的那种方式去做。但是如果我想把它重新设计一下，我建议我们重新设计一下，按照咱的想法。"', size: 22, italics: true, color: '555555' }),
        ],
      }),
      new Paragraph({
        spacing: { after: 100 },
        children: [
          new TextRun({ text: '"这个项目是目前来讲是有点紧要的，我估计在七月份之前要完成它的部署上线。"', size: 22, italics: true, color: '555555' }),
        ],
      }),

      // 行程
      new Paragraph({ text: '议题 3：行程安排确认', heading: HeadingLevel.HEADING_2, spacing: { before: 300, after: 100 } }),
      new Paragraph({
        spacing: { after: 100 },
        children: [
          new TextRun({ text: '周洋涛将于6月6日（明天）下午飞北京，约一周后（下周日）返回。', size: 22 }),
        ],
      }),

      // 任务清单
      new Paragraph({ text: '四、任务清单', heading: HeadingLevel.HEADING_1, spacing: { before: 400, after: 200 } }),
      ...createTaskTable(),

      // 待解决问题
      new Paragraph({ text: '五、待解决问题', heading: HeadingLevel.HEADING_1, spacing: { before: 400, after: 200 } }),
      new Paragraph({
        spacing: { after: 100 },
        children: [new TextRun({ text: '⚠️ 梅祖具体什么时候联系？明天还是后天？（周洋涛明天下午在飞机上，需提前协调）', size: 22 })],
      }),
      new Paragraph({
        spacing: { after: 100 },
        children: [new TextRun({ text: '⚠️ 大赛系统的底层代码何时能给到？是否需要签署保密协议？', size: 22 })],
      }),
      new Paragraph({
        spacing: { after: 100 },
        children: [new TextRun({ text: '⚠️ 北京出差期间能否正常推进项目？是否需要远程协作工具？', size: 22 })],
      }),

      // 后续安排
      new Paragraph({ text: '六、后续安排', heading: HeadingLevel.HEADING_1, spacing: { before: 400, after: 200 } }),
      new Paragraph({
        spacing: { after: 100 },
        children: [new TextRun({ text: '1. 领导将拉微信群，包含梅祖及其前后端团队', size: 22 })],
      }),
      new Paragraph({
        spacing: { after: 100 },
        children: [new TextRun({ text: '2. 梅祖预计明天或后天单独找周洋涛沟通项目细节', size: 22 })],
      }),
      new Paragraph({
        spacing: { after: 100 },
        children: [new TextRun({ text: '3. 先在现有系统上做技术尝试，验证能否快速接入', size: 22 })],
      }),
      new Paragraph({
        spacing: { after: 100 },
        children: [new TextRun({ text: '4. 下次正式汇报：北京回来后（约6月14-15日）', size: 22 })],
      }),

      // 备注
      new Paragraph({ text: '', spacing: { before: 400 } }),
      new Paragraph({
        children: [
          new TextRun({ text: '记录人：Claude AI（基于现场录音转写整理）', size: 18, color: '999999' }),
        ],
      }),
      new Paragraph({
        children: [
          new TextRun({ text: '生成日期：2026年6月5日', size: 18, color: '999999' }),
        ],
      }),
    ],
  }],
});

// --- Helper Functions ---

function createInfoTable() {
  const headerCell = (text) => new TableCell({
    width: { size: 2500, type: WidthType.DXA },
    shading: { type: ShadingType.SOLID, color: 'f0f0f0' },
    children: [new Paragraph({ children: [new TextRun({ text, size: 22, bold: true })], spacing: { before: 60, after: 60 } })],
  });
  const cell = (text, opts = {}) => new TableCell({
    width: { size: 6500, type: WidthType.DXA },
    children: [new Paragraph({ children: [new TextRun({ text, size: 22, ...opts })], spacing: { before: 60, after: 60 } })],
  });

  const rows = [
    new TableRow({ children: [headerCell('会议主题'), cell('金峰业务讨论 & 大赛系统项目启动')] }),
    new TableRow({ children: [headerCell('日期'), cell('2026年6月5日（周五）下午')] }),
    new TableRow({ children: [headerCell('地点'), cell('中新广州知识城发展规划馆')] }),
    new TableRow({ children: [headerCell('参会人'), cell('领导（项目负责人）、周洋涛')] }),
    new TableRow({ children: [headerCell('涉及人员'), cell('施越（金峰项目）、梅祖（大赛项目，前阿里P级技术组）')] }),
    new TableRow({ children: [headerCell('记录人'), cell('Claude AI')] }),
  ];

  return [new Table({ rows, width: { size: 9000, type: WidthType.DXA } })];
}

function createTaskTable() {
  const header = (text, width) => new TableCell({
    width: { size: width, type: WidthType.DXA },
    shading: { type: ShadingType.SOLID, color: '1a1a1a' },
    children: [new Paragraph({
      children: [new TextRun({ text, size: 20, bold: true, color: 'ffffff' })],
      spacing: { before: 60, after: 60 },
      alignment: AlignmentType.CENTER,
    })],
  });

  const cell = (text, width, opts = {}) => new TableCell({
    width: { size: width, type: WidthType.DXA },
    children: [new Paragraph({
      children: [new TextRun({ text, size: 20, ...opts })],
      spacing: { before: 60, after: 60 },
    })],
  });

  const tasks = [
    ['1', '找施越获取金峰项目完整材料（800MB硬盘内容），全面了解业务', '周洋涛', '6月6日前', '🔴 紧急'],
    ['2', '搜索"大数据挑战赛"官网，熟悉参考站点UI/交互设计', '周洋涛', '6月7日前', '🔴 紧急'],
    ['3', '等梅祖联系，对接大赛系统具体需求和技术方案', '周洋涛', '6月7-8日', '🔴 紧急'],
    ['4', '💡 提前构思大赛报名系统的UI/UX设计方案草图', '周洋涛', '6月10日前', '🟡 重要'],
    ['5', '大赛系统UI/UX设计开发（全新设计，不照搬旧版）', '周洋涛', '7月前', '🔴 紧急'],
    ['6', '大赛系统交互逻辑重构（基于现有底层代码）', '周洋涛+梅祖', '7月前', '🔴 紧急'],
    ['7', '💡 北京出差期间保持线上协作，确保项目不中断', '周洋涛', '持续', '🟡 重要'],
    ['8', '技术尝试：验证外部系统能否快速接入现有网站', '周洋涛', '近期', '🟢 日常'],
  ];

  const rows = [
    new TableRow({ children: [header('#', 500), header('任务内容', 4800), header('负责人', 1200), header('截止时间', 1200), header('优先级', 1300)] }),
    ...tasks.map(([n, task, owner, deadline, priority]) => {
      const isUrgent = priority.includes('🔴');
      return new TableRow({
        children: [
          cell(n, 500),
          cell(task, 4800),
          cell(owner, 1200, { bold: true }),
          cell(deadline, 1200, { color: isUrgent ? 'c0392b' : '333333', bold: isUrgent }),
          cell(priority, 1300),
        ],
      });
    }),
  ];

  return [new Table({ rows, width: { size: 9000, type: WidthType.DXA } })];
}

// Generate file
const buf = await Packer.toBuffer(doc);
const outPath = 'C:/Users/Lenovo/Desktop/会议纪要-2026-06-05-中新广州知识城发展规划馆.docx';
writeFileSync(outPath, buf);
console.log('✅ 会议纪要已保存到桌面:', outPath);
