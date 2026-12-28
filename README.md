# DataLens · Rokid 云端样表演示

这个仓库专用于短时演示。只使用内置的河西、东湖虚构周报。原 store_system 和本地完整版独立保留。

## AIUI 眼镜端源码

[storesystem 八页源码](aiui/storesystem/) 来自 Studio 文件和分段粘贴的代码。运行 `python aiui/build.py` 会在 `aiui/` 生成八页备份 `storesystem-original.zip` 和九页整包 `storesystem-weekly.zip`。九页版首页第一项进入数镜周报。下方第 5 步会在 `aiui/cloud/` 生成真机用的同名整包，请在新项目中测试。

原八页保留模拟数据，配置为空时不会请求 Flask。只有新增周报连接 DataLens FastAPI，两个模块的门店和金额相互独立。

[独立周报工程](aiui/weekly_standalone/) 的入口是 [pages/report.ink](aiui/weekly_standalone/pages/report.ink)。请在独立测试项目中使用，保留原来的 storesystem 八页工程。

仓库中的周报默认连接 `http://127.0.0.1:8765`。真机上的这个地址指向眼镜自身。云端联调请按下方第 5 步生成带 HTTPS 地址的压缩包。修改页面时编辑 `aiui/report.template` 和 `web/client.js`，再运行 `python aiui/build.py` 更新本地版。

## 启动

1. 在私有仓库中创建 2 核 Codespace，先核对剩余免费用量。开发容器安装依赖并运行后端测试。如果自动构建中断，执行 `python -m pip install -r requirements.txt`。
2. 第一次运行前执行 `python -m unittest test_server test_cloud`，测试期间 8765 应空闲。用 `python codespace.py` 启动单实例，不使用通用 cloud_server.py 启动公网演示。
3. 在另一个终端执行 `cat .datalens/admin`，密钥仅用于本人登录，不分享终端。每次启动都会重新生成密钥并撤销旧会议。端口保持 Private 进行本地检查，访问 /healthz 查看版本。
4. 需要外部设备时，仅在测试窗口将 8765 临时设为 Public。转发 URL 以 Ports 中显示的 HTTPS 地址为准。知道地址的人都能访问登录页并申请配对，请仅批准自己设备显示的六位码。未提供生产级防滥用保护。
5. 执行 `python link_cloud.py "https://${CODESPACE_NAME}-8765.app.github.dev"`。它会校验证书、服务标识和预检。将 aiui/cloud/weekly_standalone.zip 下载、解压并导入独立的 AIUI 测试工程。aiui/cloud/store_system.zip 只有三处增量，不可覆盖完整工程。勿把 GitHub 访问令牌写入眼镜。
6. 登录管理端后直接新建会议并授权净额。眼镜申请配对，电脑批准。网页“数镜 2.0”可替代眼镜进行浏览器联调，不能与真机同时占用同一设备角色。手机使用私人入会码，输入会议屏显示的另一组六位码。先查河西店实收，前滑切换净额，单击准备，手机取消；重新准备后前滑确认。期望 40,000 → 48,000，环比 +20.0%。公屏仅收到授权字段。
7. 会后结束会议，确认清屏。恢复 Private，停止进程和 Codespace，核对存储用量。再次启动后检查转发地址是否变化。

## 限制

样表模式关闭 Excel 上传和服务端录音转写，保留手机文本、眼镜系统语音与按键。数据库与管理密钥在忽略目录 .datalens 中，不进入 Git。仅部署普通应用文件，构建时产生的带服务域名的工程包不提交。

[执行计划](CODESPACES_PLAN.md) · [交互设计](DESIGN-2.0.md) · [GitHub 端口转发](https://docs.github.com/en/codespaces/developing-in-a-codespace/forwarding-ports-in-your-codespace)
