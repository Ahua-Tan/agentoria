# Paperclip 集成基础层

## 当前决策

Agentoria 不重新实现组织、项目和基础任务管理。第一阶段以 Paperclip 作为管理底座，Agentoria 通过外部 Adapter、插件和独立能力包扩展。

```text
Paperclip
  ├── Organization / Agent / Project / Task
  ├── Run / Session / Heartbeat
  ├── Workspace / Budget / Approval
  └── Adapter registry

Agentoria extensions
  ├── Model Gateway
  ├── Agent Runtime contract
  ├── Memory Engine
  ├── Team templates
  ├── Evaluation
  └── Domain plugins
```

## 第一条垂直切片

1. Agent 使用 Agentoria Model Gateway 调用一个 OpenAI-compatible API。
2. Gateway 支持多轮消息、结构化工具调用、超时和错误分类。
3. 运行记录只保存元数据和脱敏结果，不保存 API Key。
4. Paperclip Adapter 只接收受控的 Agent Run 上下文。
5. 先完成只读工具调用，再开放代码工作区和写操作。

## 不在第一切片内

- 不修改 Paperclip 的核心数据库表。
- 不自动合并分支。
- 不连接真实交易账户。
- 不让 Agent 修改权限、审计或发布配置。
- 不引入第二个常驻任务调度器。

## 适配器边界

```ts
Paperclip Adapter
  -> Agentoria Runtime contract
    -> Model Gateway
      -> OpenAI-compatible endpoint
```

Adapter 负责把平台的 Agent Run 转成运行时输入；Model Gateway 负责协议兼容、超时、错误和用量；业务插件负责工具与领域知识。三者不应互相持有数据库连接或绕过权限检查。

## 验收条件

- [ ] 使用 mock fetch 完成一次普通多轮请求
- [ ] 请求包含模型、消息和工具 schema
- [ ] 返回值可规范化成文本、工具调用和用量
- [ ] 401、429、5xx 被分类为可审计错误
- [ ] 超时会中止请求
- [ ] 测试输出不包含 API Key
- [ ] 本地 Node.js 自检通过
