# AGENTS.md

1. **先读规范再动手**：修改任何代码前先读根目录 `SPEC.md`，严禁擅自扩充“第一版明确不做”里的任何功能。
2. **严格模块分层**：API 请求逻辑放 `src/background/`，页面交互与 Shadow DOM 放 `src/content/`，配置页放 `src/options/`，公共类型放 `src/shared/`，禁止在 Content Script 中直接请求大模型接口。
3. **小步交付与人工验收**：每次只实现或修改一个独立功能点（如先做骨架与 Options 页，再做划词图标，再做流式卡片）；每步完成后必须跑通 `tsc --noEmit` 与构建，并暂停等待用户在 Chrome 加载插件人工验收。
4. **单点修复与 Git 回滚**：用户反馈问题或贴截图时，只做最小范围单点修复，严禁推倒重做正常模块；每验收通过一步即提示或执行 `git commit`。
5. **保持精简**：不引入重型 UI 框架或未约定的第三方库，优先使用原生 TypeScript + Shadow DOM。
