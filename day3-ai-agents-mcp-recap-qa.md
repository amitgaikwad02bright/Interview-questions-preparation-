# AI Engineering Recap: Agents, Tool Use, MCP, Reliability & Evals (Interview Q&A)

Revision of the CCAF-style topics, answered from real experience with the multi-agent pharma stock pipeline (Anthropic SDK, TypeScript) and a local Python MCP server.
Each answer is written to be said out loud in 20-40 seconds, with extra detail below for follow-ups.

> API-specific details (stop reasons, structured output options, context-editing features) change over time. Check the current Anthropic docs before relying on exact names in code.

## Contents

1. [The agent loop](#1-the-agent-loop)
2. [Tool definitions and failures](#2-tool-definitions-and-failures)
3. [MCP](#3-mcp)
4. [Reliability: structured output and evals](#4-reliability-structured-output-and-evals)
5. [Multi-agent pipelines and context management](#5-multi-agent-pipelines-and-context-management)
6. [Your project story](#6-your-project-story)
7. [Quick self-check](#7-quick-self-check)

---

## 1. The agent loop

### Q1. Walk through the agent loop for: "What's the latest price of this stock, and is it up from last week?" (tools: `get_price`, `get_history`)

**Answer:**
1. Your code sends the **system prompt, the user message and the tool definitions** to the model
2. The model replies with `stop_reason: "tool_use"` and one or more `tool_use` blocks (tool name, input arguments and an id). Here it asks for both tools
3. **Your code** runs `get_price` and `get_history` with those arguments
4. Your code calls the model again with the **full message history**: the original user message, the assistant message containing the `tool_use` blocks, then a **user message containing the `tool_result` blocks**, each carrying the matching `tool_use_id`
5. The model uses the results and produces the final answer (`stop_reason: "end_turn"`)

**Follow-up details:**
- **The model never executes anything** for client-side tools. It only asks. Your code runs the tool, so you control permissions, timeouts and validation
- The loop continues **while the stop reason is `tool_use`** and ends on `end_turn`. Always add a **max-iterations guard**, so a confused model can't loop forever and burn tokens
- The model may request tools in **parallel** (as here) or **sequentially** when the second depends on the first
- Other stop reasons to handle explicitly: `max_tokens` (output cut off) and `refusal`

> "The agent loop: send messages and tool definitions, check the stop reason, run any requested tools myself, append the tool results, and repeat until end_turn, with an iteration cap."

---

## 2. Tool definitions and failures

### Q2. What are the parts of a tool definition? Which part matters most?

**Answer:** `name`, `description` and `input_schema` (JSON Schema, with `properties`, a type and description for each, and a `required` array). For `get_price`: name `get_price`, description "get the latest price for a stock", and a required string property `ticker`.

The model relies mostly on the **name and description** to decide *when* to call a tool.

**Follow-up details:**
- Write the description as: what the tool does, **when to use it and when not to**, and what the output looks like. Vague descriptions are the top cause of wrong tool choices
- Each property's description matters too: state formats ("ticker symbol such as AAPL, not the company name") and use `enum` for limited values
- **Validate arguments in your code** before running the tool. The model's input is untrusted

### Q3. What should you do when a tool fails (for example `get_price` times out)?

**Answer:** Don't crash the loop. Return a `tool_result` with **`is_error: true`** and a clear message, so the model knows what happened and can decide the next step: retry, use another tool, or tell the user.

**Follow-up details:**
- **Retry transient failures in your code first** (timeouts, 5xx) with backoff. Report to the model only if retries fail
- Write the error **for the model**: actionable and short, with no stack traces and no secrets
- Say whether it's worth retrying: "unknown ticker XYZ" is permanent, "timeout" is temporary

> "I send tool failures back as results with is_error true and an actionable message. My code retries transient errors first, and the model decides what to do next."

---

## 3. MCP

### Q4. What problem does MCP solve, and how is it different from defining tools in the API request?

**Answer:** MCP (Model Context Protocol) is a **standard protocol** for exposing tools and data to AI applications. It solves the **N x M integration problem**: without a standard, each of N apps needs custom glue for each of M services. With MCP, each side implements the protocol once, and a server can be shared and reused. A client discovers tools with `tools/list` instead of you writing definitions by hand.

- **API tools:** you define the tools in the request, and **your code executes them**
- **MCP:** a separate **server owns the tools** and their execution. The host connects, lists the tools, and routes the model's calls to the server

### Q5. What can an MCP server expose?

**Answer:** Three things, each with a different controller:

| Primitive | Purpose | Controlled by |
|---|---|---|
| **Tools** | Actions the model can call | The model |
| **Resources** | Data or context to read | The application |
| **Prompts** | Reusable prompt templates | The user (for example slash commands) |

Clients can also offer features back to the server, such as sampling.

### Q6. How does Claude Desktop talk to your local MCP server?

**Answer:**
- The **host** is the app (Claude Desktop). It contains one or more **MCP clients**, and each client keeps a **1:1 connection to one server**
- Messages are **JSON-RPC 2.0**
- Two transports, which are **alternatives**:
  - **stdio** for a **local** server: the host launches your script as a subprocess (from the command and args in its config file) and they exchange messages over stdin and stdout
  - **Streamable HTTP** for a **remote** server, usually with OAuth (this replaced the older HTTP+SSE transport)

**The stdio gotcha:** stdout *is* the protocol channel, so a stray `print()` corrupts the messages. Log to **stderr** or a file.

> "MCP is a standard protocol so tools are defined once and reused across hosts. A client connects to a server over stdio locally or Streamable HTTP remotely, using JSON-RPC, and discovers tools, resources and prompts."

---

## 4. Reliability: structured output and evals

### Q7. How do you make the model return JSON in a fixed shape reliably?

**Answer:** Two reliable options:
1. **Structured outputs:** pass a JSON schema in the output format config, and the response is constrained to it
2. **Forced tool use:** define a tool whose `input_schema` is the shape you want, set `tool_choice` to force it, and read the tool's input as your JSON

**Follow-up details:**
- **A schema guarantees shape, not truth.** A price can be well-formed and wrong, so keep business validation
- **Validate in your code anyway** (Zod or Pydantic), and handle output cut off by `max_tokens` and refusals. On a validation failure, retry once with the error fed back
- Keep schemas simple, use `enum` for fixed choices, and make fields optional or nullable when data may be missing, so the model isn't forced to invent values
- Forced `tool_choice` can conflict with some features (such as extended thinking), so check the docs for your model

> "I'd use structured outputs or forced tool use, then validate with Zod, because a schema guarantees shape and not truth."

### Q8. How would you evaluate whether a prompt change made the pipeline better?

**Answer:** Use **LLM-as-judge** in a **separate context**, plus the pieces that make the score trustworthy:

1. A fixed **golden dataset** (30-100 representative inputs, with expected facts or reference answers where possible), so the same questions are compared before and after
2. A **rubric** for the judge: factual accuracy against the tool data, risks covered, no unsupported claims, format, with defined scales (not a vague "rate 1-10")
3. **Deterministic checks first**: schema validity, numbers matching the tool results, right tools called. They're cheaper and more reliable than a judge
4. **Calibrate the judge against humans**: hand-label a sample and check agreement. Judges have biases (favouring longer answers, their own style, position)
5. A **hold-out set** checked only at the end, so you don't overfit prompts to the tuning set
6. **Variance:** outputs differ run to run, so run each case several times and look at the cases that got worse, not only the average
7. Track **cost and latency**, and for agents, evaluate the **tool-call trajectory** (right tools, sensible order, no needless loops)

> "I'd keep a golden dataset, run deterministic checks plus an LLM judge with a rubric calibrated on human labels, compare versions on the same set with a hold-out, and track cost and latency."

---

## 5. Multi-agent pipelines and context management

### Q9. Why use multiple agents instead of one agent with all the tools?

**Answer:** An **orchestrator-worker** pattern: a coordinator agent calls task-specific subagents as tools. Each agent has its **own context**, and only a condensed answer comes back to the coordinator.

**Benefits:**
- **Context isolation:** a subagent's noisy intermediate work stays out of the coordinator's context
- **Specialisation:** a focused prompt and a **small tool set** improve tool choice and allow least privilege
- **Parallelism:** independent subagents can run at once, cutting latency
- Each piece can be tested and evaluated independently

**Costs and risks (interviewers listen for these):**
- **More total tokens** and latency, because each subagent has its own prompt and context. Multi-agent is not a token saver
- **Information loss at handoffs:** the coordinator only sees what the subagent returned
- Harder debugging (you need tracing across agents) and coordination bugs (duplicated or conflicting work)
- Pass **structured outputs** (schemas) between agents, not free text
- **When not to:** if one agent with a few tools is reliable enough, keep it simple

> "I split into a coordinator and specialised subagents for context isolation, focused tools and parallelism, accepting extra tokens and handoff loss, and only when a single agent isn't reliable enough."

### Q10. How do you keep the context window under control in a long agent run?

**Answer:**
1. **Trim tool results at the source:** return only the fields the model needs, paginate, truncate large payloads. This is the cheapest fix and the one people forget
2. **Compaction:** summarise when the context passes a size, keeping what the next steps depend on (decisions, IDs, open questions, constraints). Vague summaries lose them
3. **Clear stale tool results** once they've been used (some APIs have built-in context editing, so check the current docs)
4. **External memory:** write notes or intermediate results to files or a store, and retrieve them **just in time**, so the context holds pointers and not data
5. **Subagents for noisy work**, returning only a condensed result
6. **Prompt caching** reduces the **cost and latency** of a stable prefix (system prompt, tool definitions), but it does **not** enlarge the window

> "I keep context small by returning minimal tool results, clearing stale ones, compacting with a careful summary, and storing detail outside the context for retrieval when needed."

---

## 6. Your project story

Prepare a 2-minute answer to: **"Walk me through your pharma stock analysis pipeline."** Cover, in order:

1. **The problem:** what the pipeline decides or produces, and for whom
2. **The architecture:** a coordinator and specialised subagents, and what each one does
3. **Data flow:** the tools and data sources, and how agents pass structured results to each other
4. **Reliability:** schemas and validation, tool-error handling, retries, the iteration cap
5. **Evaluation:** how you know it works (golden set, judge, deterministic checks)
6. **Trade-offs and next steps:** token cost, handoff loss, what you'd improve

Also prepare the same short story for the **MCP server**: what it exposes, how Claude Desktop connects (stdio), and one bug you hit (for example, stdout logging corrupting messages).

---

## 7. Quick self-check

Answer out loud, without looking:

- [ ] Walk through the agent loop, including the message history on the second call
- [ ] List the stop reasons and what to do for each
- [ ] Name the three parts of a tool definition, and say what makes a good description
- [ ] How do you report a tool failure to the model, and what do you retry in your own code first?
- [ ] What problem does MCP solve, and how does it differ from API tools?
- [ ] Tools vs resources vs prompts, and who controls each
- [ ] stdio vs Streamable HTTP, and why `print()` breaks a stdio server
- [ ] Two ways to get reliable JSON, and why you still validate
- [ ] Six parts of a trustworthy eval setup
- [ ] Benefits and costs of multi-agent, and when not to use it
- [ ] Five ways to control context size
- [ ] Your pipeline story in 2 minutes
