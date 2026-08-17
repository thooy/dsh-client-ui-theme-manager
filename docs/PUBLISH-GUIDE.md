# GitHub 发布指南（新手向）

本文按"正常发布流程"逐步说明，适合第一次在 GitHub 发布项目的人。
发布产物：**源码仓库 + Release 页面 + 可直接安装的 zip**。

---

## 0. 准备

- 注册 [GitHub](https://github.com) 账号（没注册的话）。
- 本机安装 [Git](https://git-scm.com/downloads)（Windows 装好后用"Git Bash"或 PowerShell 执行 git 命令）。
- 项目根目录：`dsh-client-ui-theme-manager/`（本仓库内容）。

---

## 1. 创建 GitHub 仓库

1. 打开 https://github.com/new
2. **Repository name**：`dsh-client-ui-theme-manager`（或你喜欢的名字，如 `dsh-dream-skin`）
3. Description：`Dream Skin theme manager for DeepSeek Harness Web (visual theme picker in Settings)`
4. 可见性：`Public`（要发布给别人用，必须公开）
5. **不要**勾选 "Add a README" / ".gitignore" / "license"（仓库里已经有，避免冲突）
6. 点 **Create repository**

创建后页面会显示推送命令（见下一步）。

---

## 2. 本地初始化并推送到 GitHub

在项目根目录执行（`D:\数字孪生\dsh-client-ui-theme-manager`）：

```powershell
git init
git add .
git commit -m "feat: dsh-client-ui-theme-manager v1.4.0"
git branch -M main
git remote add origin https://github.com/<你的用户名>/dsh-client-ui-theme-manager.git
git push -u origin main
```

> `<你的用户名>` 换成你的 GitHub 用户名。第一次 push 会弹出登录（浏览器授权或 Personal Access Token）。

**避免误传**：发布前确认 `.gitignore` 生效（`node_modules`、`*.zip`、`.state` 等不会进仓库）：
```powershell
git status
```

---

## 3. 构建发布包（zip + 校验和）

```powershell
powershell -ExecutionPolicy RemoteSigned -File .\scripts\build-release.ps1
```

产物在 `release/` 目录：

- `dsh-client-ui-theme-manager-1.4.0.zip` —— 用户下载后解压即安装
- `SHA256SUMS.txt` —— 校验和（可选，供用户核对）

> `release/` 已被 `.gitignore` 忽略，不会进仓库；zip 只作为 Release 附件上传。

---

## 4. 创建 Release（最关键的一步）

1. 打开你的仓库页面 → 右侧 **Releases** → **Create a new release**（或仓库主页 → **Create a new release**）
2. **Choose a tag**：输入 `v1.4.0`，点 "Create new tag on publish"（tag 与 package.json 版本一致）
3. **Target**：`main`
4. **Release title**：`v1.4.0 - Dream Skin theme manager`
5. **描述**（建议直接贴）：

```markdown
## 功能
- 设置 → Dream Skin 换肤：10 套内置主题 + 创建/导入(zip)/导出 + 背景图 + 暂停换肤
- 刷新/重开页面主题即时生效，全程不闪官方浅色
- 兼容 DreamSkin 主题包（.zip 直接导入）

## 安装
1. 下载 dsh-client-ui-theme-manager-1.4.0.zip 并解压
2. 运行 install.ps1
3. 重启 dsh web + Ctrl+F5，设置 → Dream Skin 换肤

## 兼容性
- dsh 0.1.0-rc.6 · Chrome/Edge 111+ · Windows/macOS/Linux
```

6. **拖拽上传附件**：把 `release/dsh-client-ui-theme-manager-1.4.0.zip` 和 `release/SHA256SUMS.txt` 拖进 "Attach binaries" 区域
7. 点 **Publish release**

发布完成 ✅ —— 其他人到仓库 **Releases** 页就能下载安装了。

---

## 5. 后续更新（发新版本时）

1. 改代码后：
   - 更新 `package.json` 的 `version`（如 `1.4.1`）
   - 更新 `lib/client.js` 顶部的 `VERSION`（保持一致）
   - 在 `CHANGELOG.md` 加条目
2. 推送：`git add . && git commit -m "release v1.4.1" && git push`
3. 重跑 `scripts/build-release.ps1` 生成新 zip
4. 按第 4 步创建新 Release，tag 用 `v1.4.1`

---

## 6. 发布到 npm（让"原生插件方式"可用）

插件已支持 **`dsh plugin --profile web add dsh-client-ui-theme-manager` 原生安装**
（包内声明了 `dsh.bundle` + `cordis.patch.yml`，已在测试 profile 上验证通过）。
前提是把包发布到 npm：

```powershell
npm login                          # 首次需注册 npm 账号
npm publish --dry-run              # 预览将发布的文件（package.json 的 files 已限定）
npm publish
```

发布后，用户即可原生安装：

```powershell
dsh plugin --profile web add dsh-client-ui-theme-manager
dsh plugin --profile web rm dsh-client-ui-theme-manager   # 卸载
```

> 注意（已写进 README）：原生方式与 zip 方式**二选一**，混用会产生重复入口。
> 原生方式不注入首帧引导样式（加载瞬间可能闪一下官方浅色），零闪烁推荐 zip 方式。

**版本一致性**：每次发新版，`npm publish` 的版本必须与 GitHub Release 的 tag、
`package.json`、`lib/client.js` 的 `VERSION` 完全一致（都是 `1.4.0` → `1.4.1` …）。

---

## 7. 发布后检查清单

- [ ] Release 页面能打开，zip 可下载
- [ ] 用**干净环境**验证：解压 zip → 运行 install.ps1 → 重启 dsh → Ctrl+F5 → 设置里出现「Dream Skin 换肤」
- [ ] SHA256SUMS.txt 与 zip 一致（`Get-FileHash -Algorithm SHA256 你的.zip`）
- [ ] README 中的安装步骤与实际一致
