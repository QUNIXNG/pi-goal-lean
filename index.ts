// @narumitw/pi-goal 0.58.2。工具始终在上游允许列表内，空闲时仅隐藏声明。
import upstream from './node_modules/@narumitw/pi-goal/dist/index.ts';
import { concise, desktopState } from './common.ts';
import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';

const descriptions = {
  goal_complete: 'Only for the latest active Goal contract. Use its exact goal_id. Summarize evidence verifying ALL requirements; never partial progress.',
  goal_blocked: 'Latest active goal_id only. Same external blocker for 3+ consecutive Goal turns: give evidence, turn count and required action. Not for clarification.',
  goal_wait: 'Latest active goal_id only. Arrange external wake first; call alone with reason. Optional resume_after_ms is a safety deadline.',
};

export default function goalLean(pi: ExtensionAPI) {
  const current = desktopState(pi, 'pi-deck-goal-mode');
  type Ctx = import('@earendil-works/pi-coding-agent').ExtensionContext;
  let session: Ctx | undefined;
  let pause: (ctx: Ctx) => Promise<void>;
  let visible = false;
  let running = false;
  function desktop(ctx: Ctx) {
    const state = current(ctx);
    return state?.enabled && state.phase === 'active';
  }
  // 桌面命令由宿主先执行，可能不经过 input。续轮和定时唤醒也要检查。
  async function reconcile(ctx: Ctx) {
    if (running && desktop(ctx)) await pause(ctx);
  }
  for (const event of ['input','before_agent_start','agent_end','agent_settled'] as const) {
    pi.on(event, (_, ctx) => reconcile(ctx));
  }
  function update(status: unknown) {
    // 耗尽预算后上游仍可能要求用 goal_complete 收尾。
    running = status === 'active';
    const next = status === 'active' || status === 'budget_limited';
    if (next === visible) return;
    visible = next;
    // 刷新声明而非自行添加工具，保留宿主和其它扩展的限制。
    pi.setActiveTools(pi.getActiveTools());
  }
  pi.on('session_start', (_, ctx) => {
    session = ctx;
    const entries = ctx.sessionManager.getBranch();
    const state = entries.findLast(e => e.type === 'custom' && e.customType === 'goal-state');
    if (state?.type === 'custom') update((state.data as any)?.goal?.status);
    else update(entries.some(e => e.type === 'custom' && e.customType === 'goals-state') ? 'active' : null);
  });
  upstream({ ...pi,
    registerCommand(name, command) {
      if (name !== 'goal') return pi.registerCommand(name, command);
      pause = async ctx => { await command.handler('pause', ctx as any); };
      pi.registerCommand('autogoal', { ...command, description: command.description.replace('/goal', '/autogoal'),
        async handler(args, ctx) {
          await reconcile(ctx);
          if (desktop(ctx) && !/^(status|clear|pause)$/i.test(args.trim())) {
            ctx.ui.notify('桌面目标正在运行，请先 /goal pause，再用 /autogoal。', 'warning');
            return;
          }
          // 只改命令提示，不改目标正文、持久状态或发给模型的内容。
          const ui = new Proxy(ctx.ui, { get(target, key) {
            if (key !== 'notify') return Reflect.get(target, key);
            return (text: string, level?: 'info'|'warning'|'error') =>
              target.notify(text.replace(/(open |Use |Usage: )\/goal\b/g, '$1/autogoal'), level);
          }});
          await command.handler(args, new Proxy(ctx, { get(target, key) {
            return key === 'ui' ? ui : Reflect.get(target, key);
          }}));
          await reconcile(ctx);
        },
      });
    },
    sendUserMessage(text, options) {
      if (session && desktop(session)) {
        void reconcile(session);
        return;
      }
      return pi.sendUserMessage(text, options);
    },
    appendEntry(type, data) {
      pi.appendEntry(type, data);
      if (type === 'goal-state') update((data as any)?.goal?.status);
    },
    registerTool(tool) {
      const desc = descriptions[tool.name as keyof typeof descriptions];
      if (!desc) return pi.registerTool(tool);
      pi.registerTool({ ...concise(tool, desc), prepareLoadout: () =>
        visible ? undefined : { hiddenDeclarations: [tool.name] } });
    },
  });
}