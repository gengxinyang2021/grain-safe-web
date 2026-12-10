import type { RegulationReference } from '@/types'

export const REGULATIONS: RegulationReference[] = [
  {
    id: 'REG-CS-01',
    documentName: '《工贸企业有限空间作业安全规定》',
    clauseNo: '第十三条、第十四条',
    redLine: 'confined_space',
    summary: '未履行有限空间作业审批手续或未落实“先通风、再检测、后作业”原则严禁入仓作业。',
    fullText:
      '工贸企业实施有限空间作业前，应当严格执行作业审批制度，履行内部审批手续；作业前必须进行通风和气体检测，氧含量低于 19.5% 或有毒有害气体超标时，严禁人员进入。'
  },
  {
    id: 'REG-CS-02',
    documentName: '《工贸企业有限空间作业安全规定》',
    clauseNo: '第十五条',
    redLine: 'confined_space',
    summary: '有限空间作业必须安排专人全程连续监护，监护人员不得擅自离开作业现场。',
    fullText:
      '监护人员应当全程进行监护，与作业人员保持实时联络，不得离开作业现场或者进入有限空间参与作业；发现异常情况时应当立即组织撤离并启动应急处置。'
  },
  {
    id: 'REG-FM-01',
    documentName: '《粮油储藏 磷化氢环流熏蒸技术规程》',
    clauseNo: '第 6.3 条、第 8.2 条',
    redLine: 'fumigation',
    summary: '熏蒸与散气作业期间，PH3 浓度超过 0.20 ppm 时必须佩戴正压式空气呼吸器或防毒面具，严禁无防护进入。',
    fullText:
      '实施磷化氢熏蒸、检查及散气作业人员必须持证上岗并两人以上协同作业；作业环境磷化氢浓度超过安全阈值（0.20 ppm）时，必须佩戴有效呼吸防护装备，未佩戴防毒面具严禁进入仓内或熏蒸隔离区。'
  },
  {
    id: 'REG-FM-02',
    documentName: '《粮食仓储企业重大事故隐患判定标准（试行）》',
    clauseNo: '第四条（二）',
    redLine: 'fumigation',
    summary: '气体检测报警仪器超期未检定/标定或失效，仍开展熏蒸、气调或入仓作业的，判定为重大事故隐患。',
    fullText:
      '熏蒸、充氮气调及有限空间作业未配备有效气体检测报警仪器，或固定式/便携式 PH3、O2 传感器超过强制检定标定周期仍投入作业核验的，应当判定为重大事故隐患并立即停工整改。'
  },
  {
    id: 'REG-DUST-01',
    documentName: '《粮食仓储企业重大事故隐患判定标准（试行）》',
    clauseNo: '第五条（一）、（三）',
    redLine: 'dust_explosion',
    summary: '粉尘爆炸危险场所未开启除尘系统、积尘未清扫或违规动火作业的，判定为重大事故隐患。',
    fullText:
      '输粮地沟、工作塔、提升机房等粉尘涉爆区域，除尘系统未正常运行、粉尘浓度超限或未彻底清理积尘即开展动火、检维修作业的，构成重大事故隐患，必须立即阻断开工并挂牌督办。'
  },
  {
    id: 'REG-HA-01',
    documentName: '《粮食仓储企业重大事故隐患判定标准（试行）》',
    clauseNo: '第六条（二）',
    redLine: 'high_altitude',
    summary: '仓顶、工作塔等 2 米以上高处作业未佩戴或未正确系挂安全带、防坠落装备，严禁继续作业。',
    fullText:
      '在浅圆仓仓顶、平房仓屋面、工作塔外平台等坠落高度基准面 2 米及以上场所进行高处作业时，未按规定系挂双钩五点式安全带或未设置可靠生命线的，应立即叫停作业并纳入违规/隐患闭环。'
  }
]

export const REGULATION_MAP: Record<string, RegulationReference> = Object.fromEntries(
  REGULATIONS.map((item) => [item.id, item])
)
