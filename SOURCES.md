# SOURCES.md — 剧本创作参考与全量视听素材来源及授权记录

本文件记录单人沉浸式温情情感剧本杀《雨夜回信：旧书店的第十七封信》所参考的公开剧本杀创作范式、开源互动叙事架构，以及全部 **17 个本地化视听素材（10 张图片 + 7 段音频）** 的真实互联网公开来源、原始页面 URL、直链 URL、授权协议、作者署名与本地加工说明。

所有视听素材均已通过 `scripts/fetch_assets.py` 本地化拉取、校验并保存于 `assets/` 目录，同时在 `assets/manifest.json` 中保持结构化同步，作品运行时无需连接外网或由用户额外提供任何素材。

---

## 一、网上搜寻的剧本创作参考与开源叙事依据

### 1. 中文温情/情感剧本杀结构与治愈方法论参考

| 参考资料 | 真实可访问 URL | 对本作叙事与体验设计的具体启发 |
|---|---|---|
| **《日日是好日》剧本杀无剧透测评与温情治愈叙事参考**（游民星空/奇遇星空） | https://www.gamersky.com/handbook/202206/1494897.shtml | 借鉴“日常微空间 + 细碎生活伏笔 + 笑中带泪、非强行按头煽情”的治愈向节奏；以旧书店茶桌、压花书签、停摆挂钟等生活细节替代硬核凶案诡计，让玩家在平淡日常中慢慢察觉长辈沉默的守护。 |
| **《告别诗》剧本杀测评与时间线错位复盘参考**（游民星空/奇遇星空） | https://www.gamersky.com/handbook/202208/1510526.shtml | 借鉴“时间线错位 + 记忆盲区 + 实物证据串联”的设计方法，构建第二幕至第三幕的核心误解反转（16:55 急诊 -> ~17:15 带车票离院 -> ~17:30 晕倒 -> 事后拨停 17:40 挂钟），最终完成“迟到的和解”。 |
| **《就像风一样》亲情温情向剧本杀实测与选本参考**（新浪新闻） | https://www.sina.cn/news/article/comos_nizputw1635575.html | 借鉴体量适中、对单人体验友好的轻量机制配合高浓度亲情共鸣的结构，保证四幕加尾声情绪层层递进而不因繁琐机制出戏，最终落点在“释怀与带着光继续前行”。 |
| **单人温情治愈剧本结构范式（四幕式书信疗愈模型）** | 综合以上公开测评与单人情感本“破冰唤醒 -> 回溯细节 -> 跨时空书信解结 -> 释怀回响”设计模型 | 确立本作“雨夜推门 -> 发现停摆挂钟与涂改信稿 -> 抽丝剥茧还原时间线与资金去向 -> 打开雪松木盒读完第十七封信并亲笔回信 -> 双结局与全视角复盘”的完整情感闭环。 |

### 2. 开源互动叙事与剧本杀工程结构参考

| 开源仓库 | 真实可访问 URL | 对本作技术与交互设计的参考点 |
|---|---|---|
| **Story-to-game** | https://github.com/Shanyin-ai/Story-to-game | 参考以结构化 JSON/JS 节点驱动分支互动叙事与状态流转的建模方式，拆解 `STORY_NODES` 与选择分支契约。 |
| **WebGAL** | https://github.com/OpenWebGAL/WebGAL | 参考纯浏览器端图文声画切换、双通道音频（BGM + 环境音/一次性音效）与逐段沉浸文本呈现交互。 |
| **ai-murder-mystery** | https://github.com/ScottishFold007/ai-murder-mystery | 参考证物线索收集抽屉、阶段性推理校验与终局全视角复盘的数据组织方式。 |
| **easy-langent** | https://github.com/datawhalechina/easy-langent | 参考剧本杀人物背景、隐藏动机与线索归属的分层结构抽象，确保 8 件实体证物互不冲突且严丝合缝。 |

---

## 二、全量本地化视听素材清单（17 项，均源自 Wikimedia Commons）

> **署名与再分发合规说明**：以下素材均源自 Wikimedia Commons 公开合规授权资源（CC0 / Public Domain / CC BY 2.0 / CC BY-SA 2.0 / CC BY-SA 3.0 / CC BY-SA 4.0）。凡经过 `ffmpeg` 进行尺寸压缩（宽度等比缩放至 `<= 1600px` JPEG，`-q:v 3`）或格式转码（OGG/WAV 转 MP3 `libmp3lame -q:a 2`，兼容 Safari / iOS 与全平台浏览器）的条目，均已在下表及 `assets/manifest.json` 中显式标注 `modified: true` 与具体修改说明。

### A. 音频素材（7 项，存放于 `assets/audio/`）

| ID | 本地路径 | 剧目用途 | 字节数 | Wikimedia Commons 页面 URL | 原始直链 URL | 授权协议 | 作者署名 (Attribution) | 是否修改及说明 |
|---|---|---|---|---|---|---|---|---|
| `bgm_gymnopedie` | `./assets/audio/bgm_gymnopedie.mp3` | 第 1–3 幕主钢琴 BGM | 2,633,024 | https://commons.wikimedia.org/wiki/File:Gymnopedie_No._1..ogg | https://upload.wikimedia.org/wikipedia/commons/b/b7/Gymnopedie_No._1..ogg | CC0 | Erik Satie (perf. Teknopazzo) | `true`（使用 ffmpeg 将原始 OGG 转码为 MP3 `libmp3lame -q:a 2`，兼容 Safari / iOS） |
| `bgm_chopin_nocturne` | `./assets/audio/bgm_chopin_nocturne.mp3` | 第 4 幕揭秘与结局 BGM | 2,457,475 | https://commons.wikimedia.org/wiki/File:Chopin_Nocturne_No._2_in_E_Flat_Major,_Op._9.ogg | https://upload.wikimedia.org/wikipedia/commons/0/04/Chopin_Nocturne_No._2_in_E_Flat_Major%2C_Op._9.ogg | CC0 | Frédéric Chopin (perf. Peter Johnston) | `true`（使用 ffmpeg 将原始 OGG 转码为 MP3 `libmp3lame -q:a 2`，兼容 Safari / iOS） |
| `amb_rain` | `./assets/audio/amb_rain.mp3` | 贯穿雨夜的细雨环境底噪 | 252,804 | https://commons.wikimedia.org/wiki/File:Sound_of_rain.ogg | https://upload.wikimedia.org/wikipedia/commons/8/8a/Sound_of_rain.ogg | CC BY-SA 3.0 | Effib | `true`（使用 ffmpeg 将原始 OGG 转码为 MP3 `libmp3lame -q:a 2`，兼容 Safari / iOS） |
| `sfx_clock` | `./assets/audio/sfx_clock.mp3` | 检视挂钟/解谜时刻滴答声 | 384,290 | https://commons.wikimedia.org/wiki/File:Clock_ticking.ogg | https://upload.wikimedia.org/wikipedia/commons/5/56/Clock_ticking.ogg | Public Domain | natalie | `true`（使用 ffmpeg 将原始 OGG 转码为 MP3 `libmp3lame -q:a 2`，兼容 Safari / iOS） |
| `sfx_page_turn` | `./assets/audio/sfx_page_turn.mp3` | 翻阅信件/书页/日记声 | 40,632 | https://commons.wikimedia.org/wiki/File:Turning_a_page.ogg | https://upload.wikimedia.org/wikipedia/commons/6/6b/Turning_a_page.ogg | Public Domain | planish | `true`（使用 ffmpeg 将原始 OGG 转码为 MP3 `libmp3lame -q:a 2`，兼容 Safari / iOS） |
| `sfx_doorbell` | `./assets/audio/sfx_doorbell.mp3` | 序幕推开旧书店风铃门声 | 116,737 | https://commons.wikimedia.org/wiki/File:Doorbell-old-tring.ogg | https://upload.wikimedia.org/wikipedia/commons/b/b9/Doorbell-old-tring.ogg | Public Domain | Wikimedia Commons contributor | `true`（使用 ffmpeg 将原始 OGG 转码为 MP3 `libmp3lame -q:a 2`，兼容 Safari / iOS） |
| `sfx_chime` | `./assets/audio/sfx_chime.mp3` | 解开密码锁/真相共振清音 | 225,144 | https://commons.wikimedia.org/wiki/File:415061_gsb1039_clock-chime-tubebells-handbells-vibes.wav | https://upload.wikimedia.org/wikipedia/commons/0/01/415061_gsb1039_clock-chime-tubebells-handbells-vibes.wav | CC0 | gsb1039 | `true`（使用 ffmpeg 将原始 WAV 转码为 MP3 `libmp3lame -q:a 2`，兼容 Safari / iOS） |

### B. 视觉素材（10 项，存放于 `assets/images/`）

| ID | 本地路径 | 剧目用途 | 字节数 | Wikimedia Commons 页面 URL | 原始直链 URL | 授权协议 | 作者署名 (Attribution) | 是否修改及说明 |
|---|---|---|---|---|---|---|---|---|
| `scene_rain_window` | `./assets/images/scene_rain_window.jpg` | 序幕：雨夜窗景 | 254,496 | https://commons.wikimedia.org/wiki/File:Rain_drops_on_a_glass.jpg | https://upload.wikimedia.org/wikipedia/commons/0/04/Rain_drops_on_a_glass.jpg | CC BY-SA 4.0 | Chinmayee Mishra | `true`（使用 ffmpeg 从 3264px 等比缩放至 1600px 宽 JPEG，`-q:v 3`） |
| `scene_cozy_coffee` | `./assets/images/scene_cozy_coffee.jpg` | 第一幕：暖光茶桌与台灯 | 61,621 | https://commons.wikimedia.org/wiki/File:Hot_Coffee_on_a_rainy_day_-_Flickr_-_DeaPeaJay.jpg | https://upload.wikimedia.org/wikipedia/commons/8/8d/Hot_Coffee_on_a_rainy_day_-_Flickr_-_DeaPeaJay.jpg | CC BY-SA 2.0 | DeaPeaJay | `true`（使用 ffmpeg 从 3601px 等比缩放至 1600px 宽 JPEG，`-q:v 3`） |
| `scene_bookshop` | `./assets/images/scene_bookshop.jpg` | 第二幕：旧书店书架角落 | 74,545 | https://commons.wikimedia.org/wiki/File:Buchladen.jpg | https://upload.wikimedia.org/wikipedia/commons/8/8e/Buchladen.jpg | Public Domain | Wikimedia Commons | `false`（原图宽 600px <= 1600px，原样保存） |
| `scene_cosy_night` | `./assets/images/scene_cosy_night.jpg` | 第三幕：深夜案头与音乐角 | 189,554 | https://commons.wikimedia.org/wiki/File:Rainy_cosy_night_with_coffee_and_acoustics.jpg | https://upload.wikimedia.org/wikipedia/commons/f/f5/Rainy_cosy_night_with_coffee_and_acoustics.jpg | CC BY-SA 4.0 | HolyCrocsEmperor | `true`（使用 ffmpeg 从 2000px 等比缩放至 1600px 宽 JPEG，`-q:v 3`） |
| `scene_dawn_cleared` | `./assets/images/scene_dawn_cleared.jpg` | 第四幕/尾声：雨停后的清晨天光 | 159,165 | https://commons.wikimedia.org/wiki/File:Rain_is_gone_-_Flickr_-_shioshvili.jpg | https://upload.wikimedia.org/wikipedia/commons/b/ba/Rain_is_gone_-_Flickr_-_shioshvili.jpg | CC BY-SA 2.0 | shioshvili | `true`（使用 ffmpeg 从 2048px 等比缩放至 1600px 宽 JPEG，`-q:v 3`） |
| `prop_old_letter` | `./assets/images/prop_old_letter.jpg` | 线索：泛黄信封与旧信（用于急诊单/退票底单/第十七封信道具底图） | 411,974 | https://commons.wikimedia.org/wiki/File:Old_letter_-_Agadir_1988.jpg | https://upload.wikimedia.org/wikipedia/commons/b/b5/Old_letter_-_Agadir_1988.jpg | Public Domain | Unknown author | `true`（使用 ffmpeg 从 2730px 等比缩放至 1600px 宽 JPEG，`-q:v 3`） |
| `prop_handwritten_note` | `./assets/images/prop_handwritten_note.jpg` | 线索：手写涂改信稿与收据（用于草稿信/汇款底单道具底图） | 489,849 | https://commons.wikimedia.org/wiki/File:Frances_(Appleton)_Longfellow_to_Emmeline_(Austin)_Wadsworth,_7_July_1839_(c81b1e4a-7b57-40fc-8f34-e467680f28f2).jpg | https://upload.wikimedia.org/wikipedia/commons/7/71/Frances_%28Appleton%29_Longfellow_to_Emmeline_%28Austin%29_Wadsworth%2C_7_July_1839_%28c81b1e4a-7b57-40fc-8f34-e467680f28f2%29.jpg | Public Domain | Fanny Longfellow | `true`（使用 ffmpeg 从 2543px 等比缩放至 1600px 宽 JPEG，`-q:v 3`） |
| `prop_old_clock` | `./assets/images/prop_old_clock.jpg` | 线索：停在 17:40 的老挂钟 | 68,719 | https://commons.wikimedia.org/wiki/File:Old_Clock_Close_Up.jpg | https://upload.wikimedia.org/wikipedia/commons/c/ce/Old_Clock_Close_Up.jpg | CC BY-SA 4.0 | Illymarry | `true`（使用 ffmpeg 从 5472px 等比缩放至 1600px 宽 JPEG，`-q:v 3`） |
| `prop_pressed_flower` | `./assets/images/prop_pressed_flower.jpg` | 线索：夹在画册里的百日草压花书签 | 426,042 | https://commons.wikimedia.org/wiki/File:Pressed_flower.jpg | https://upload.wikimedia.org/wikipedia/commons/0/0a/Pressed_flower.jpg | CC BY-SA 4.0 | Geo_Lightspeed7 | `true`（使用 ffmpeg 从 3264px 等比缩放至 1600px 宽 JPEG，`-q:v 3`） |
| `prop_antique_key` | `./assets/images/prop_antique_key.jpg` | 线索：留给林栀的黄铜旧钥匙 | 195,337 | https://commons.wikimedia.org/wiki/File:Modern_key_(FindID_777015).jpg | https://upload.wikimedia.org/wikipedia/commons/0/0a/Modern_key_%28FindID_777015%29.jpg | CC BY 2.0 | West Yorkshire Archaeology Advisory Service | `true`（使用 ffmpeg 从 5799px 等比缩放至 1600px 宽 JPEG，`-q:v 3`） |

---

## 三、素材复现与校验说明

1. 如需重新核验或补全本地素材，可在项目根目录运行：
   ```bash
   python scripts/fetch_assets.py
   ```
2. 脚本严格遵守 Wikimedia Commons 礼貌抓取规范：设置合规 `User-Agent`、单次请求间隔 `>= 2.0s`、支持 HTTP `429/503` `Retry-After` 与指数退避重试（最多 6 次）、支持幂等断点跳过，并在本地生成与更新 `assets/manifest.json`（`schemaVersion: 1`）。
3. 作品运行时的“关于与素材来源”弹窗（`sources-modal`）直接读取 `./assets/manifest.json`，与本文件保持单一数据源同步。
