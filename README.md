# Agentoria

> 开源 Agent 组织操作系统
>
> The open-source operating system for building, managing, and evolving AI organizations.

Agentoria 用组织、岗位、技能、工具、记忆、任务、工作流和审批，把多个 AI Agent 组织成可持续运行、可审计、可扩展的虚拟团队。

软件研发团队是第一个业务场景；未来可以扩展到金融投研、加密货币模拟交易、新闻情报、数据分析和其他业务团队。

## 目标

- 让 Agent 拥有稳定的身份、职责、权限和工作记忆
- 让 Agent 组成公司、部门、团队和项目
- 让不同 Agent 通过任务、报告和工作流协作，而不是无限群聊
- 让模型、MCP、API、代码执行器和业务插件可以独立替换
- 让 AI 团队在人工审批和自动测试下，逐步完善平台本身

## 设计原则

1. **人定义目标和边界，Agent 负责执行，程序负责确定性校验。**
2. **模型与 Agent 身份分离。** 更换模型不应丢失员工的工作经历。
3. **权限由平台强制执行。** 不把安全边界只写在提示词里。
4. **任务、运行、会话和记忆分离。** 失败可以恢复，结果可以审计。
5. **业务能力插件化。** 核心平台不绑定 Gate、股票或某一种编程工具。
6. **第一阶段只允许测试环境和人工批准的代码变更。**

## 目标架构

```text
用户 / Owner
      │
      ▼
组织控制层：Organization · Agent · Team · Task · Policy · Approval
      │
      ▼
Agent Runtime：对话 · 记忆 · 工具调用 · 调度 · 协作 · 预算
      │
      ▼
Adapter：模型 API · MCP · Codex · Claude Code · HTTP · Program Agent
      │
      ▼
Execution：Git 工作区 · 容器沙箱 · Windows/Linux Runner
      │
      ▼
业务插件：Software Engineering · Research · Crypto Trading · Custom
```

## 当前状态

项目刚建立，处于架构验证阶段。优先完成：

1. Agent、组织、任务和运行的最小数据模型
2. OpenAI-compatible 模型网关
3. 工具权限和审计日志
4. 第一个软件研发团队模板
5. 从需求到补丁、测试、审查、人工批准的闭环

## 目录

```text
apps/       可运行应用
packages/   核心库和 SDK
plugins/    业务插件
docs/       架构、决策和开发文档
```

## 开源协议

本项目使用 [MIT License](LICENSE)。第三方依赖和未来引入的上游代码仍以各自许可证为准。
