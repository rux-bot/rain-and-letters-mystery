/**
 * 《雨夜回信：旧书店的第十七封信》
 * 四大交互解谜与回信仪式关卡配置
 */

/** @typedef {{
 *   id: string,
 *   timeLabel: string,
 *   text: string,
 *   correctOrder: number,
 *   clueRef: string
 * }} TimelineItem */

export const PUZZLES = {
  timeline_act2: {
    id: 'timeline_act2',
    type: 'timeline',
    title: '记忆时间轴还原',
    prompt: '结合刚翻出的急诊单、车票退票凭证与墙上的老挂钟，将 2023 年 10 月 14 日发生的事按真实因果先后顺序排列：',
    /** @type {TimelineItem[]} */
    items: [
      {
        id: 'tl_1_clinic',
        timeLabel: '16:55',
        text: '在市立医院眼科急诊确诊“突发视网膜玻璃体积血”，医嘱要求立即卧床静养手术。',
        correctOrder: 0,
        clueRef: 'c5_clinic_receipt'
      },
      {
        id: 'tl_2_slip_out',
        timeLabel: '约 17:15',
        text: '不顾护士劝阻，揣着提前买好的 17:40 短途送站车票偷偷溜出医院，想赶赴月台送别。',
        correctOrder: 1,
        clueRef: 'c6_train_ticket'
      },
      {
        id: 'tl_3_collapse',
        timeLabel: '约 17:30',
        text: '赶往车站途中因失血眩晕倒在半路，错过进站时间，车票留下“未检票退票”记录。',
        correctOrder: 2,
        clueRef: 'c6_train_ticket'
      },
      {
        id: 'tl_4_stop_clock',
        timeLabel: '当夜回店后',
        text: '独自回到空荡荡的旧书店，亲手用折纸卡住摆锤，将挂钟定格在你发车的 17:40。',
        correctOrder: 3,
        clueRef: 'c2_stopped_clock'
      }
    ],
    initialOrder: ['tl_3_collapse', 'tl_1_clinic', 'tl_4_stop_clock', 'tl_2_slip_out'],
    wrongHint: '对照急诊单与退票底单：16:55 确诊后，他约 17:15 偷偷带着短途车票溜出医院，约 17:30 晕倒在途中，事后回店才将挂钟停在了 17:40。',
    successMessage: '时间线合拢了——16:55 确诊后他仍于 17:15 偷偷赶去送你，17:30 倒在途中；回到空店后，他把挂钟永远停在了你出发的 17:40。',
    nextNodeId: 'act3_woodbox'
  },

  deduction_act3: {
    id: 'deduction_act3',
    type: 'clue_pairing',
    title: '字里行间的真相推演',
    questions: [
      {
        id: 'q1_absence',
        prompt: '第一问：为何挂钟停在发车时刻 17:40，他却没能出现在月台？',
        requiredClueIds: ['c5_clinic_receipt', 'c6_train_ticket'],
        hint: '请从证物袋中选出两件能同时证明“他原本买票要去送你”与“他突发眼疾无法成行”的证物。',
        revelation: '16:55 确诊后他于约 17:15 带着短途送站车票溜出医院赶赴 17:40 列车，却在约 17:30 途中晕倒；事后回到空荡书店，他亲手将挂钟拨停在 17:40（“出发的时刻”）。'
      },
      {
        id: 'q2_letter',
        prompt: '第二问：那封被揉皱又涂改的信背后，周叔真正想藏起来的付出是什么？',
        requiredClueIds: ['c3_draft_letter', 'c7_remittance_slip'],
        hint: '对比被划掉的字迹和汇款底单及藏书收据，看看店里的 ¥18,600 最终流向了哪里。',
        revelation: '盘掉二楼藏书的 ¥18,600 没有留给自己治病，而是化作了寄往北方美院的匿名助学金。'
      }
    ],
    nextNodeId: 'act3_lock'
  },

  diary_lock: {
    id: 'diary_lock',
    type: 'passcode',
    title: '雪松木盒的四位铜锁',
    prompt: '木盒铜锁刻着“出发的时刻”。请输入四位数字解开十六封信底层的日记：',
    answer: '1740',
    digits: 4,
    hint: '还记得旧书店墙上那座永远停住的老挂钟吗？时针与分针定格在傍晚五点四十分。',
    successMessage: '“咔哒”一声，铜锁松开——十六封写好未寄的信封下方，第十七封信静静躺着。',
    unlockClueId: 'c8_final_diary',
    nextNodeId: 'act4_seventeenth_letter'
  },

  reply_ritual: {
    id: 'reply_ritual',
    type: 'reply_letter',
    title: '寄往那场雨的回信',
    prompt: '灯还亮着。选一句你想落笔放在回信开头的话，或留下一句属于你自己的心声：',
    presets: [
      {
        id: 'preset_forgive',
        label: '“周叔，那场雨已经停了，谢谢你替我撑了这么久的伞。”'
      },
      {
        id: 'preset_remember',
        label: '“十岁那年的百日草书签，我一直记着；这次换我带着光去看你。”'
      },
      {
        id: 'preset_grow',
        label: '“原来沉默背后藏着这么多笨拙的温柔，我不再怪自己，也不再怪你了。”'
      }
    ],
    maxCustomLength: 120,
    emptyHint: '请至少选择一句回信寄语，或亲手写下几句想对周叔说的话再封缄。',
    nextNodeId: 'act4_final_choice'
  }
};
