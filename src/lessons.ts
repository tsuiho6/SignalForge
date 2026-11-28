import type { Line } from './physics'
import type { Stackup } from './microstrip'
import type { PdnSettings } from './pdn'
import type { channelDefaults } from './channel'

type Setup =
  | { lab: 'tdr'; line: Line }
  | { lab: 'pcb'; stack: Stackup; line: Line }
  | { lab: 'channel'; stack: Stackup; settings: typeof channelDefaults }
  | { lab: 'pdn'; settings: PdnSettings; cursorHz: number }
export type Trial = { label: string; reading: string; setup: Setup }
type Lesson = {
  id: string; domain: string; question: string; explanation: string[]; equation: string;
  conditions: string; measure: string; trials: [Trial, Trial]; followup: string; limit: string
  checkpoints?: [string, string, string][]
}

const line: Line = {z0:50,rs:50,rl:50,length:1,er:4,volts:1,rise:0.4}
const stack = {width:0.4,height:0.2,dk:4.2}
const channel = {length:0.5,loss:8,load:50,rate:1}
const pdn: PdnSettings = {
  c1:{uf:10,esrMohm:6,eslNh:1}, c2:{uf:0.1,esrMohm:8,eslNh:0.4}, targetMohm:100, parallel:false
}
export const lessons: Lesson[] = [
  {
    id:'reflection',domain:'传输线 / TDR',question:'为什么会反射？',
    explanation:[
      '波沿均匀线路前进时，电压与电流之比由线路的特性阻抗 Z₀ 决定。到达负载后，总电压与总电流还要满足负载的伏安关系。如果负载电阻和 Z₀ 不同，单靠入射波就无法同时满足这两个条件，于是产生返回源端的波。',
      '以 50 Ω 线接 150 Ω 负载为例，电压反射系数是 +0.5。0.5 V 入射波产生 +0.25 V 回波。源端要等一个往返时间才看见它；因为这里源端匹配，回波到达后被吸收。'
    ],equation:'ΓL = (RL − Z₀) / (RL + Z₀)',
    conditions:'1 m 无损线，Z₀ 和源阻抗均为 50 Ω，εeff = 4。激励为 1 V 阶跃，上升时间 0.4 ns。只改负载。',
    measure:'看绿色 CH1。前沿从 0.5 V 平台开始比较，重点看 13.34 ns 往返时刻之后的电平。',
    trials:[
      {label:'匹配负载 · 50 Ω',reading:'0.50 V，无回波台阶',setup:{lab:'tdr',line}},
      {label:'失配负载 · 150 Ω',reading:'0.75 V，台阶升高 0.25 V',setup:{lab:'tdr',line:{...line,rl:150}}}
    ],
    followup:'把线长加倍，回波时间也应加倍。再切换开路与短路，比较同一时刻台阶的方向。若把源阻抗也改成失配值，可以在「反射路径」里追踪后续往返。',
    limit:'这里负载为纯电阻。容性或感性负载的反射系数随频率变化，返回波形也会改变。'
  },{
    id:'eye',domain:'通道 / 眼图',question:'为什么眼图会闭合？',
    explanation:[
      '眼图把许多比特按同一时钟折叠到一起。如果上一个比特的响应还没消退，当前的“1”或“0”就会因前面的码型不同而落在不同电压上。这种记忆效应叫码间干扰。',
      '提高数据速率会缩短每个比特的时间，同时把信号的奈奎斯特频率移向更高频。这里通道的高频损耗更大，发送器的上升时间又保持不变。比较中心采样点：一旦最低的“1”低于最高的“0”，该相位就找不到一个能分开这组样本的判决门限。'
    ],equation:'中心眼高 = max(0, 最低高电平 − 最高低电平)',
    conditions:'载入 PCB 截面 W/h = 0.40/0.20 mm、εr = 4.2。线长 0.50 m，收发端均为 50 Ω，1 GHz 损耗为 8 dB/m，上升时间 40 ps。只改速率。',
    measure:'比较眼图的 0.5 UI 竖线与「中心眼高」。频响曲线应当重合，奈奎斯特标记从 0.5 GHz 移到 4 GHz。',
    trials:[
      {label:'低速 · 1 Gb/s',reading:'约 323 mV，中心可区分',setup:{lab:'channel',stack,settings:channel}},
      {label:'高速 · 8 Gb/s',reading:'0 mV，中心采样重叠',setup:{lab:'channel',stack,settings:{...channel,rate:8}}}
    ],
    followup:'保持 8 Gb/s，把线长缩短或把损耗调低。观察中心眼高能否恢复，并对照奈奎斯特频率处的 S21。',
    limit:'这里的“闭合”指固定码型在指定采样相位的垂直开口为零。实验忽略噪声、随机抖动与时钟恢复，不能据此估算误码率。'
  },{
    id:'antiresonance',domain:'电源完整性 / PDN',question:'为什么多加一颗电容，阻抗反而更高？',
    explanation:[
      '真实去耦支路还含有串联电阻 ESR 与串联电感 ESL。低于自谐振频率时，支路呈容性；超过它以后，支路逐渐呈感性。10 µF 和 100 nF 这两颗电容的自谐振频率不同。',
      '在两处自谐振频率之间，一条支路的感性电纳可与另一条的容性电纳部分抵消。电源路径也参与并联。当总导纳的幅度变小，负载端看到的阻抗就会抬高，形成反谐振峰。'
    ],equation:'|ZPDN| = 1 / |Y电源 + Y₁ + Y₂|',
    conditions:'供电路径 10 mΩ + 2 nH；C1 为 10 µF / 6 mΩ / 1 nH，C2 为 100 nF / 8 mΩ / 0.4 nH（容量 / ESR / ESL）。目标为 100 mΩ。只改变 C2 是否接入。',
    measure:'游标已对准约 15.39 MHz。比较同一频率处的阻抗与目标线，而不是比较两条曲线各自的最低点。',
    trials:[
      {label:'仅接入 C1',reading:'64.1 mΩ，低于目标',setup:{lab:'pdn',settings:pdn,cursorHz:15.39e6}},
      {label:'并联 C1 与 C2',reading:'354.3 mΩ，超过目标',setup:{lab:'pdn',settings:{...pdn,parallel:true},cursorHz:15.39e6}}
    ],
    followup:'保持并联，把 C2 的 ESR 从 8 mΩ 调到 60 mΩ。阻尼增强后，局部峰值降到约 88.8 mΩ。再检查其他频率：一个峰低于目标，并不保证整个频带都达标。',
    limit:'结果基于集中参数 RLC 模型与固定的有效容量。实际板上的安装电感、器件偏压和电源平面都会影响峰的位置与高度。'
  },{
    id:'source-termination',domain:'传输线 / TDR',question:'为什么接收端跳变一次后，还会出现第二个台阶？',
    explanation:[
      '把接收端看成高阻输入，并先用开路近似。到达负载的电压波会同极性反射，端口电压增加入射波幅的两倍。波返回驱动器后遇到的是源阻抗：若源阻抗等于线路阻抗，能量被吸收，接收端就没有第二次跳变。',
      '把源阻抗降到 25 Ω，最初发射的波从 0.500 V 增至 0.667 V。开路接收端先升到 1.333 V。返回的波遇到源端时，ΓS = −1/3，于是又有一个 −0.222 V 的行波向负载传播。到达开路端后，它让接收电压下降约 0.444 V。这个向下台阶来自驱动器一侧。'
    ],equation:'V发射 = Vs Z₀ / (Rs + Z₀)　　ΓS = (Rs − Z₀) / (Rs + Z₀)',
    conditions:'1 V 阶跃驱动 1 m、50 Ω 无损线，εeff = 4，负载开路。比较 50 Ω 与 25 Ω 的总源阻抗。',
    measure:'读橙色 CH2。第一次到达在 6.67 ns，下一次到达在 20.01 ns。将游标放在 8 ns 和 22 ns 附近的平坦段，再切换到「反射路径」追踪第三程。',
    trials:[
      {label:'源端匹配 · 50 Ω',reading:'CH2 在两个平台均为 1.000 V',setup:{lab:'tdr',line:{...line,rl:Infinity}}},
      {label:'源端失配 · 25 Ω',reading:'CH2 从 1.333 V 降到 0.889 V',setup:{lab:'tdr',line:{...line,rl:Infinity,rs:25}}}
    ],
    checkpoints:[['发射幅度','0.500 V','0.667 V'],['负载电压 · 8 ns','1.000 V','1.333 V'],['负载电压 · 22 ns','1.000 V','0.889 V']],
    followup:'若驱动器本身的等效输出电阻约为 25 Ω，在驱动端串联约 25 Ω 即可得到第一组的总源阻抗。先预测这会如何改变第一个平台，再把 Rs 调回 50 Ω 验证。',
    limit:'无损单段线、理想开路和常数源阻抗。实际高阻输入的引脚电容会改变反射波前，驱动器的输出阻抗也可能随电压变化。'
  },{
    id:'width-echo',domain:'PCB / 时域反射',question:'只改走线宽度，为什么回波会翻转方向？',
    explanation:[
      '在相同介质厚度与基材上，把微带线加宽会改变单位长度的电容与电感，使特性阻抗降低。固定用 50 Ω 电阻接收：窄线的阻抗高于负载，反射电压为负；宽线的阻抗低于负载，反射电压为正。',
      '在源端看到的台阶还取决于发射幅度和源端对返回波的反应。先用 PCB 页预测符号，再带入 TDR 读源端台阶。两组的回波时间也略有差别，因为微带线加宽还会改变有效介电常数。'
    ],equation:'ΔV源端 = V发射 · ΓL · (1 + ΓS)',
    conditions:'介质厚度 0.20 mm、εr = 4.2。源和负载均为 50 Ω，线路长 1 m，阶跃 1 V。只改变整段走线的宽度。',
    measure:'在 PCB 页先看 Z₀ 和 ΓL，然后点「带入 TDR 观察反射」。在绿色曲线第一个返回台阶的前后各读一次电压，取两者之差。',
    trials:[
      {label:'窄线 · 0.20 mm',reading:'72.49 Ω，返回台阶向下',setup:{lab:'pcb',stack:{...stack,width:.2},line}},
      {label:'宽线 · 0.80 mm',reading:'31.25 Ω，返回台阶向上',setup:{lab:'pcb',stack:{...stack,width:.8},line}}
    ],
    checkpoints:[['负载反射系数','−0.184','+0.231'],['首次回波','11.63 ns','12.32 ns'],['源端电压变化','−88.7 mV','+109.2 mV']],
    followup:'在两种宽度之间寻找 ΓL 最接近零的位置，记录宽度。将线长加倍再观察：回波时刻会变，理想无损模型中的 ΓL 不变。',
    limit:'这里比较两块各有一段均匀微带线的板。局部颈缩有两个阻抗界面，产生的波形不能用整段换宽直接代替。'
  },{
    id:'lossless-s21',domain:'通道 / 功率传输',question:'损耗设为零，为什么 S21 仍低于 0 dB？',
    explanation:[
      'S21 描述入射功率波有多少到达匹配的输出端口。即使铜和介质都不耗能，线路与端口的失配也会把部分能量送回输入端。要判断能量去了哪里，应在同一个频率同时读 S11 和 S21，并把 dB 换成功率比例。',
      '取 22.96 Ω 走线，两端都接 50 Ω。在 0.5 GHz 附近，8 cm 接近四分之一导波波长，输入端看到的阻抗接近 Z₀²/RL，明显偏离 50 Ω。16 cm 则接近半波长，输入端近似重现负载。线更长，在这个频点却传过去更多功率。'
    ],equation:'无损双端口：|S11|² + |S21|² = 1　　功率比例 = 10^(dB/10)',
    conditions:'PCB 线宽 1.20 mm、介质厚度 0.20 mm、εr = 4.2。端口均为 50 Ω，损耗 0 dB/m，速率 1 Gb/s 固定读数频点为 0.50 GHz。只改线长。',
    measure:'比较「频率响应」下方同一个奈奎斯特频点的两项 dB 读数。对于 8 cm 线，把 −2.4 dB 换算为功率，约 58% 传到端口 2。',
    trials:[
      {label:'近四分之一波长 · 8 cm',reading:'S21 约 −2.4 dB',setup:{lab:'channel',stack:{...stack,width:1.2},settings:{...channel,length:.08,loss:0}}},
      {label:'近半波长 · 16 cm',reading:'S21 约 0.0 dB',setup:{lab:'channel',stack:{...stack,width:1.2},settings:{...channel,length:.16,loss:0}}}
    ],
    checkpoints:[['S11 @ 0.50 GHz','−3.7 dB','−39.0 dB'],['反射功率','42.46%','0.013%'],['传输功率','57.54%','99.987%']],
    followup:'把损耗调高，再将两项 dB 读数分别换算成功率后相加。此时总和小于 1，差额是模型中耗散的功率。看完整条曲线，检查 16 cm 的优势是否覆盖所有频率。',
    limit:'两端采用实数参考阻抗，端口 2 无外加入射波。功率相加要在线性单位下进行。接近 0 dB 的显示值已经舍入。'
  },{
    id:'damping-tradeoff',domain:'电源完整性 / 阻尼',question:'选更低 ESR 的电容，哪个频段反而更糟？',
    explanation:[
      '在 C2 自己的串联谐振处，容抗和感抗相消，较低的 ESR 让这条支路能更有效地旁路电流。但在两颗电容之间的反谐振处，总电纳发生抵消。很小的 ESR 提供的阻尼也小，阻抗峰就可能变得很尖。',
      '因此需要检查负载关心的频带。本例在约 25.16 MHz 处比较两种器件，再看约 15 MHz 的局部峰。哪一种器件在第一处阻抗更低？哪一种能让第二处低于 100 mΩ？这两问会给出不同答案。'
    ],equation:'电容支路自谐振：fSR = 1 / (2π√(ESL · C))',
    conditions:'两颗电容均接入。C1 为 10 µF / 6 mΩ / 1 nH；C2 为 100 nF、0.4 nH。电源路径为 10 mΩ + 2 nH，目标 100 mΩ。只改变 C2 的 ESR。',
    measure:'游标先放在 C2 的自谐振频率 25.16 MHz，读取负载端总阻抗。再点「游标移至峰值」，比较两个频段的取舍。',
    trials:[
      {label:'低阻尼 · 8 mΩ',reading:'谷附近约 8.0 mΩ，峰值超标',setup:{lab:'pdn',settings:{...pdn,parallel:true},cursorHz:25.16e6}},
      {label:'增加阻尼 · 60 mΩ',reading:'谷附近约 51.3 mΩ，峰值低于目标',setup:{lab:'pdn',settings:{...pdn,parallel:true,c2:{...pdn.c2,esrMohm:60}},cursorHz:25.16e6}}
    ],
    checkpoints:[['|Z| @ 25.16 MHz','8.0 mΩ','51.3 mΩ'],['反谐振峰','354.3 mΩ','88.8 mΩ'],['峰值位置','15.39 MHz','15.19 MHz']],
    followup:'保持双电容配置，从 8 mΩ 慢慢增加 C2 的 ESR，记录峰值第一次落到目标线以下的设置。再把目标改成 50 mΩ，看看同一设置是否还满足这两个观察频点。',
    limit:'阈值只对当前网络和选定频点有效。实际设计还需考虑允许纹波、负载频谱及元件容差。'
  }
]

