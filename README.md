# 山谷入冬

一个面向手机横屏的第三人称 3D 狗熊生存 Demo。玩家可以在同一存档里觅食、过夜、成长、结伴和养育幼崽。山谷和动物模型在浏览器中用原生 WebGL 绘制，所有运行文件都在 `docs/` 中。

## 棕熊模型

用 Blender 打开 `art/Brown Bear.blend` 可以查看连续体表、分层毛束、面部细节和骨架。动作编辑器里有 Idle、Walk 和 Strike 三个动作。桌面和手机使用同一套模型，游戏端通过 GPU 骨骼蒙皮播放动作。

模型的生成与游戏资源导出脚本为 `art/build_bear.py`。在项目根目录运行 `blender --background --factory-startup --python art/build_bear.py` 会重新生成源文件和 `docs/assets/brown-bear.js`。

## 打开试玩

电脑上用 Edge 或 Chrome 打开 `docs/index.html` 即可离线游玩。首次进入时先走近浆果丛，摘一份浆果，跟随洞口标记回家。点“巢穴”存粮，再次互动并休息即可长大。

手机可通过 GitHub Pages 访问。若电脑已经安装 Python，也可以在项目根目录运行以下命令，在同一 Wi-Fi 中用手机浏览器打开 `http://电脑的局域网IPv4地址:8000/`。关闭终端或按 Ctrl+C 即可停止试玩服务。

```powershell
python -m http.server 8000 --directory docs
```

## 操作与存档

| 动作 | 电脑 | 手机 |
| --- | --- | --- |
| 移动、转动视角 | WASD、鼠标拖动 | 左下摇杆、拖动场景 |
| 采食、捕鱼、使用洞穴 | E | 右下金色互动键 |
| 嗅闻目标方向 | Q | 嗅闻 |
| 掌击、撕咬、突进 | 空格、R、F | 对应技能键 |
| 暂停、保存、切换存档 | Esc 或右上角暂停 | 右上角暂停 |

每天觅食后可回洞休息，每 12 点成长升 1 级。2 级开放撕咬，3 级开放突进与伴侣相遇，4 级起可在北坡找到首领“断牙”。在月牙滩等金色按钮显示“扑鱼！”时点击，两天分别给母熊送鱼，再领她回洞。分两天为家庭各留出 2 点冬储，即可养出第一只幼崽。

三个档位保存在当前设备的浏览器中。切换浏览器、访问地址或设备会进入各自的存档空间。清除浏览器站点数据会清除对应存档。

## GitHub 托管

将 `docs/` 目录随项目提交到仓库。在仓库的 **Settings → Pages** 中选 **Deploy from a branch**，选择游戏代码所在分支和 **/docs**，保存后即可使用 Pages 给出的试玩网址。更新该分支的游戏文件后，Pages 会重新发布。发布方式和账户要求见 [GitHub Pages 官方说明](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)。
