import type { Line } from './physics'
import type { Stackup } from './microstrip'
import type { PdnSettings } from './pdn'
import type { channelDefaults } from './channel'

type Setup =
  | { lab: 'tdr'; line: Line }
  | { lab: 'channel'; stack: Stackup; settings: typeof channelDefaults }
  | { lab: 'pdn'; settings: PdnSettings; cursorHz: number }
export type Trial = { label: string; reading: string; setup: Setup }
type Lesson = {
  id: string; domain: string; question: string; explanation: string[]; equation: string;
  conditions: string; measure: string; trials: [Trial, Trial]; followup: string; limit: string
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
  }
]

