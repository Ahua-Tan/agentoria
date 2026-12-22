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
5. Adapter 先做合同校验、结果规范化和错误脱敏。
6. 先完成只读工具调用，再开放代码工作区和写操作。

## Adapter 合同

`packages/paperclip-adapter` 提供 Paperclip 到 Agentoria Runtime 的最小边界：

- 输入必须包含 `agentId`、`runId`，可选 `taskId`、`input`、工具 schema 和元数据。
- 输出状态限定为 `queued`、`running`、`completed`、`failed`、`cancelled`。
- 失败结果必须有脱敏后的 `code`、`message` 和 `retryable` 字段。
- `MockPaperclipAdapter` 用于本地闭环测试，不连接真实 Paperclip，也不执行写操作。
- API Key、Authorization、Token、Secret 等敏感字段在元数据和错误结果中统一脱敏。

这个合同让 Paperclip 适配器可以替换，而不会把 Paperclip SDK、模型供应商或交易插件耦合进 Agentoria 核心。

## 不在第一切片内

- 不修改 Paperclip 的核心数据库表。
- 不自动合并分支。
- 不连接真实交易账户。
- 不让 Agent 修改权限、审计或发布配置。
- 不引入第二个常驻任务调度器。

## 适配器边界

```text
Paperclip Adapter
  -> Agentoria Runtime contract
    -> Model Gateway
      -> OpenAI-compatible endpoint
```

Adapter 负责把平台的 Agent Run 转成运行时输入；Model Gateway 负责协议兼容、超时、错误和用量；业务插件负责工具与领域知识。三者不应互相持有数据库连接或绕过权限检查。

## 验收条件

- [x] 使用 mock fetch 完成一次普通多轮请求
- [x] 请求包含模型、消息和工具 schema
- [x] 返回值可规范化成文本、工具调用和用量
- [x] 401、429、5xx 被分类为可审计错误
- [x] 超时会中止请求
- [x] 测试输出不包含 API Key
- [x] Paperclip Adapter 合同、mock adapter 和错误脱敏测试通过
- [x] 本地 Node.js 自检通过