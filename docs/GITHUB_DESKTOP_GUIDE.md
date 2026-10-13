# English Island：GitHub Desktop 新手指引

日期：2026-10-13。本文件只解释步骤，本轮没有创建或上传仓库。

## 先理解四个词

| 名称 | 可以怎样理解 |
| --- | --- |
| Git | 保存在电脑上的程序版本记录工具 |
| GitHub | 存放 Git 仓库的在线平台，方便备份源码和协作 |
| Repository / 仓库 | 包含程序文件与修改历史的项目文件夹 |
| GitHub Desktop | 用按钮完成 Git 操作的桌面软件 |

英语小岛需要它，是为了知道每次改了什么、遇到问题能回退、换电脑继续开发，以及在准备好以后展示作品。

**GitHub 备份源码，不会自动备份手机浏览器里的教材和学习进度。** 上传仓库也不等于已经发布网站；手机流量访问仍要单独部署。

## 一、注册与安装

1. 前往 [GitHub](https://github.com/)，通过 Sign up 注册账号并完成页面要求的验证。
2. 在 [GitHub Desktop 官方网站](https://desktop.github.com/)下载安装 Windows 版本。
3. 打开 Desktop，选择 Sign in to GitHub.com，在浏览器里登录并授权 Desktop。
4. 按软件提示设置提交记录的作者名称和邮箱。若希望隐藏真实邮箱，可在 GitHub 账号设置中使用 GitHub 提供的 no-reply 邮箱。

无需把账号密码或登录凭据发给他人。

## 二、把现有源码目录纳入本地版本管理

正确目录是 `D:\学英语小程序制作`：打开后能看到 src、public、package.json。

**不要选择 site-online、dist 或 发布包。** site-online 已有一个静态发布仓库，本次新源码仓库与它用途不同。

### 推荐操作

1. Desktop 菜单选择 **File → Add local repository…**。
2. 点击 Choose，选择 `D:\学英语小程序制作`。
3. 根目录当前还不是 Git 仓库。若软件提示不是 Git repository，点击提示中的 **create a repository here**。
4. 创建窗口中核对实际路径：新仓库应仍是原目录 `D:\学英语小程序制作`。保留与现有目录对应的名称；不要在这里填写 english-island 而意外创建一个新的空子目录。
5. 已有 README 和 `.gitignore`，不要让模板覆盖它们；Git ignore 模板与 License 暂选 None，不勾选新增 README。
6. 点击 Create repository。如果显示的最终路径不是现有目录，先停止并截图，不把源码移动或复制到另一处。

上述菜单依据 [GitHub 官方：添加本地仓库](https://docs.github.com/en/desktop/adding-and-cloning-repositories/adding-a-repository-from-your-local-computer-to-github-desktop)；创建窗口会把 Name 放在 Local path 内，因此必须核对最终目录。[官方首次仓库指引](https://docs.github.com/en/desktop/overview/creating-your-first-repository-using-github-desktop)

## 三、先检查文件，再保存本地版本

在 Desktop 左侧 **Changes** 查看文件列表，点文件可以查看具体内容。

应该看到：

- src、public、scripts、可公开 docs。
- package.json、package-lock.json、Vite 和 TypeScript 配置。
- README.md、`.gitignore`、index.html、qa.html。

不应该看到：

- node_modules、.npm-cache、dist。
- site-online、发布 ZIP、部署归档、验收截图和原型参考图片。
- .env、私钥、密码、真实学习数据备份、私人教材。

当前新规则不删除任何文件，仅让 Git 忽略它们。将来任意改名的备份可能不匹配规则，因此每次提交仍需查看清单。

填写 Summary，例如 **建立英语小岛源码基线**，点击 **Commit to main**（按钮后缀以实际分支名为准）。这是保存到电脑的版本记录，还未上传。

有些 Desktop 版本在创建仓库时已自动产生 Initial commit：到 **History** 检查它是否已包含源码，避免误以为只有 README。只把尚未提交的项目文件保存为新提交，不为了重复提交随便改文件。

## 四、确认后上传到 GitHub

本轮只准备。等决定上传时：

1. 点击顶部 **Publish repository**。
2. 在线仓库名称填 `english-island`。这个名称可以和当前中文文件夹不同，不必重命名本机项目。
3. Description 可填：`A browser-based English learning app for primary school children.`
4. 第一次建议保留 **Keep this code private**，先完成源码与素材检查；要展示作品集时再决定公开。
5. 选择自己的个人账号，点击 **Publish Repository**。
6. 使用 **Repository → View on GitHub** 查看网页，确认 src 和 package.json 已上传，忽略目录未上传。

私有源码仓库与“网站拿到链接即可使用”是两件独立的事。无需登录的网站可以由私有源码构建发布。

操作依据：[GitHub 官方：用 Desktop 发布现有项目](https://docs.github.com/en/desktop/adding-and-cloning-repositories/adding-an-existing-project-to-github-using-github-desktop)。该文档里删除旧 remote 的步骤不适用于当前尚无根 Git 的目录，不要对 site-online 的 remote 做操作。

## 五、以后怎样保存版本

一次小修改完成后：

1. 保存编辑过的文件。
2. 运行 README 中的类型检查、测试与构建。
3. 打开 Desktop 的 Changes，核对只包含本次要提交的内容。
4. Summary 用一句话描述改动，例如“补充项目运行说明”或“修复手机音频播放”。
5. 点击 **Commit to main**：在本机保存一个版本。
6. 点击 **Push origin**：把这些本地版本传到 GitHub。

忘记 Push 时，最新版本还只在本机。查看 History 可以追溯过去提交；别为了清空 Changes 随便使用 Discard Changes，它会丢弃未保存到版本历史的改动。[官方提交说明](https://docs.github.com/en/desktop/making-changes-in-a-branch/committing-and-reviewing-changes-to-your-project-in-github-desktop)

将来开始较大功能，再用 Current branch → New branch 建立分支；当前先掌握“检查 → Commit → Push”即可。

## 六、当前准备状态

- README、`.gitignore`、工程体检和运行检查已准备。
- 没有建立根 Git、Commit、Push 或任何 GitHub 远程仓库。
- 旧网站和本地教材/进度没有迁移或清除。
- 下一步由你决定是否按本指引创建仓库；遇到不一致窗口可以发截图再继续。
