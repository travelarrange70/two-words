import json
import os
import random
import subprocess
import time
import urllib.parse
import urllib.request
from dataclasses import dataclass, field
from typing import Any, Callable, Dict, List, Optional


# ==============================================================================
# 1. DYNAMIC SEARCH & ALGORITHM SYNTHESIZER
# ==============================================================================
class DynamicResearchBot:
    """
    Continuously searches for relevant techniques, bug fixes, or gameplay
    algorithms and converts findings into structured parameters/rules that
    plug directly into the testing and gameplay loops.
    """

    def __init__(
        self,
        search_provider: Optional[Callable[[str, int], List[Dict[str, str]]]] = None,
        algorithm_synthesizer: Optional[Callable[[str, List[Dict[str, str]], Dict[str, Any]], Dict[str, Any]]] = None,
    ):
        self.search_provider = search_provider or self._default_web_search
        self.algorithm_synthesizer = algorithm_synthesizer or self._default_algorithm_plugin
        self.cache: Dict[str, Dict[str, Any]] = {}
        self.history: List[Dict[str, Any]] = []

    def _default_web_search(self, query: str, max_results: int = 4) -> List[Dict[str, str]]:
        """
        Lightweight DuckDuckGo Instant Answer lookup with graceful offline fallback.
        Replace with SerpAPI, Tavily, Brave Search, or an MCP search tool for full web results.
        """
        encoded = urllib.parse.quote_plus(query)
        url = f"https://api.duckduckgo.com/?q={encoded}&format=json&no_html=1&skip_disambig=1"
        results: List[Dict[str, str]] = []
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "AutonomousAgentBot/1.0"})
            with urllib.request.urlopen(req, timeout=5) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                if data.get("AbstractText"):
                    results.append({
                        "title": data.get("Heading", query),
                        "snippet": data["AbstractText"],
                        "source": data.get("AbstractURL", "duckduckgo"),
                    })
                for topic in data.get("RelatedTopics", [])[:max_results]:
                    if isinstance(topic, dict) and topic.get("Text"):
                        results.append({
                            "title": topic.get("Text", "")[:80],
                            "snippet": topic.get("Text", ""),
                            "source": topic.get("FirstURL", "duckduckgo"),
                        })
        except Exception:
            pass

        if not results:
            results.append({
                "title": f"Fallback heuristic for: {query}",
                "snippet": "Use epsilon-greedy exploration, isolate failing boundary states, and tune step/retry weights.",
                "source": "local-fallback",
            })
        return results[:max_results]

    def _default_algorithm_plugin(
        self,
        topic: str,
        findings: List[Dict[str, str]],
        current_algo_params: Dict[str, Any],
    ) -> Dict[str, Any]:
        """
        Converts search findings into concrete algorithmic knobs/rules.
        Plug in an LLM call here to generate custom heuristics, reward weights,
        search algorithms (e.g., A*, MCTS, PPO tuning), or code patch strategies.
        """
        combined_text = " ".join(f["snippet"].lower() for f in findings)
        updated = dict(current_algo_params)

        # Dynamically adjust algorithmic parameters based on retrieved signals
        if "exploit" in combined_text or "edge case" in combined_text or "exploration" in combined_text:
            updated["exploration_rate"] = min(0.65, round(updated.get("exploration_rate", 0.2) + 0.1, 3))
            updated["strategy_mode"] = "curiosity_exploit_search"
        if "timeout" in combined_text or "retry" in combined_text or "flaky" in combined_text:
            updated["max_retries"] = min(5, updated.get("max_retries", 2) + 1)
        if "path" in combined_text or "navigation" in combined_text or "astar" in combined_text or "mcts" in combined_text:
            updated["planner_algorithm"] = "heuristic_lookahead_v2"

        updated["last_researched_topic"] = topic
        updated["research_updates"] = updated.get("research_updates", 0) + 1
        return updated

    def research_and_plug_algorithm(
        self,
        query: str,
        current_algo_params: Dict[str, Any],
    ) -> Dict[str, Any]:
        findings = self.search_provider(query, 4)
        new_params = self.algorithm_synthesizer(query, findings, current_algo_params)
        record = {
            "timestamp": time.time(),
            "query": query,
            "findings_count": len(findings),
            "applied_params": dict(new_params),
        }
        self.cache[query] = record
        self.history.append(record)
        return new_params


# ==============================================================================
# 2. SELF-TESTING & SELF-FIXING LOOP (APP + GAME QA / CODE AGENT)
# ==============================================================================
@dataclass
class TestReport:
    passed: bool
    failures: List[str] = field(default_factory=list)
    observed_state: Dict[str, Any] = field(default_factory=dict)


class SelfHealingQAAgent:
    """
    Runs app/game verification checks, diagnoses failures or UI/state anomalies,
    applies patches/fixes via a pluggable fixer, and re-runs until green.
    """

    def __init__(
        self,
        test_runner: Callable[[Dict[str, Any]], TestReport],
        code_or_config_fixer: Callable[[TestReport, Dict[str, Any]], bool],
        research_bot: DynamicResearchBot,
        algo_params: Dict[str, Any],
        max_fix_cycles: int = 4,
    ):
        self.test_runner = test_runner
        self.code_or_config_fixer = code_or_config_fixer
        self.research_bot = research_bot
        self.algo_params = algo_params
        self.max_fix_cycles = max_fix_cycles

    def run_healing_loop(self, context: Dict[str, Any]) -> TestReport:
        for cycle in range(1, self.max_fix_cycles + 1):
            report = self.test_runner(context)
            if report.passed:
                print(f"[QA Loop] Cycle {cycle}: All app & gameplay checks passed.")
                return report

            print(f"[QA Loop] Cycle {cycle}: Failures detected -> {report.failures}")

            # Dynamically search for fixes/algorithms tailored to the failure mode
            failure_query = f"fix bug or edge case {' '.join(report.failures[:2])} game app testing algorithm"
            self.algo_params = self.research_bot.research_and_plug_algorithm(
                failure_query, self.algo_params
            )
            context["algo_params"] = self.algo_params

            applied = self.code_or_config_fixer(report, context)
            if not applied:
                print("[QA Loop] No fix could be applied; stopping healing cycle.")
                break

        return self.test_runner(context)


# ==============================================================================
# 3. SELF-IMPROVING GAMEPLAY LOOP (POLICY / RL / EXPLOIT DISCOVERY)
# ==============================================================================
class SelfImprovingPlaytestBot:
    """
    Plays episodes, tracks rewards and anomalies/exploits, updates a Q-table /
    heuristic policy over time, and dynamically searches for better algorithms
    when performance plateaus or falls below target.
    """

    def __init__(
        self,
        step_env_fn: Callable[[str, Dict[str, Any]], tuple],
        reset_env_fn: Callable[[], str],
        actions: List[str],
        research_bot: DynamicResearchBot,
        algo_params: Dict[str, Any],
    ):
        self.step_env_fn = step_env_fn
        self.reset_env_fn = reset_env_fn
        self.actions = actions
        self.research_bot = research_bot
        self.algo_params = algo_params

        # Tabular Q-learning baseline (swap with PPO/DQN/MCTS or engine bridge)
        self.q_table: Dict[str, Dict[str, float]] = {}
        self.learning_rate = 0.25
        self.discount = 0.9
        self.best_score = float("-inf")
        self.discovered_exploits: List[Dict[str, Any]] = []

    def _get_q(self, state: str, action: str) -> float:
        return self.q_table.setdefault(state, {a: 0.0 for a in self.actions})[action]

    def _choose_action(self, state: str) -> str:
        eps = float(self.algo_params.get("exploration_rate", 0.2))
        if random.random() < eps:
            return random.choice(self.actions)
        state_q = self.q_table.setdefault(state, {a: 0.0 for a in self.actions})
        return max(state_q, key=state_q.get)

    def train_and_playtest(
        self,
        episodes: int = 25,
        max_steps_per_episode: int = 15,
        target_score: float = 12.0,
    ) -> Dict[str, Any]:
        recent_scores: List[float] = []

        for ep in range(1, episodes + 1):
            state = self.reset_env_fn()
            total_reward = 0.0

            for step in range(max_steps_per_episode):
                action = self._choose_action(state)
                next_state, reward, done, info = self.step_env_fn(action, self.algo_params)
                total_reward += reward

                # Flag unexpected physics/state/reward anomalies as potential exploits or bugs
                if info.get("anomaly"):
                    self.discovered_exploits.append({
                        "episode": ep,
                        "step": step,
                        "state": state,
                        "action": action,
                        "info": info,
                    })

                current_q = self._get_q(state, action)
                max_next_q = max(
                    self.q_table.setdefault(next_state, {a: 0.0 for a in self.actions}).values()
                )
                updated_q = current_q + self.learning_rate * (
                    reward + self.discount * max_next_q - current_q
                )
                self.q_table[state][action] = updated_q

                state = next_state
                if done:
                    break

            recent_scores.append(total_reward)
            if total_reward > self.best_score:
                self.best_score = total_reward

            # Every 5 episodes, evaluate progress and dynamically search + plug new algorithm rules
            if ep % 5 == 0:
                avg_recent = sum(recent_scores[-5:]) / len(recent_scores[-5:])
                print(
                    f"[Gameplay Bot] Ep {ep}/{episodes} | "
                    f"Recent Avg Score: {avg_recent:.2f} | Best: {self.best_score:.2f} | "
                    f"Exploits Found: {len(self.discovered_exploits)}"
                )
                if avg_recent < target_score:
                    query = (
                        f"reinforcement learning policy optimization gameplay algorithm "
                        f"score {avg_recent:.1f} target {target_score:.1f}"
                    )
                    self.algo_params = self.research_bot.research_and_plug_algorithm(
                        query, self.algo_params
                    )
                    # Also adapt learning rate slightly from search updates
                    self.learning_rate = min(0.5, round(self.learning_rate + 0.03, 3))

        return {
            "best_score": self.best_score,
            "final_avg_score": sum(recent_scores[-5:]) / max(1, len(recent_scores[-5:])),
            "exploits": self.discovered_exploits,
            "learned_states": len(self.q_table),
            "algo_params": self.algo_params,
        }


# ==============================================================================
# 4. EXAMPLE RUNNABLE HARNESS (REPLACE WITH YOUR REAL APP / GAME / ENGINE)
# ==============================================================================
def main() -> None:
    # Shared algorithmic configuration dynamically updated by DynamicResearchBot
    algo_params: Dict[str, Any] = {
        "exploration_rate": 0.35,
        "max_retries": 2,
        "planner_algorithm": "baseline_greedy",
        "strategy_mode": "balanced",
        "gravity_bug_fixed": False,
        "ui_overlap_fixed": False,
    }

    research_bot = DynamicResearchBot()

    # --- Simulated App + Game Environment for Self-Testing & Self-Fixing ---
    def run_app_and_game_tests(ctx: Dict[str, Any]) -> TestReport:
        params = ctx["algo_params"]
        failures: List[str] = []

        # Example: hook real CLI/Playwright/Unity/Godot test commands via subprocess
        # cmd = ["pytest", "tests/"]
        # proc = subprocess.run(cmd, capture_output=True, text=True)
        if not params.get("ui_overlap_fixed"):
            failures.append("ui_hud_overlap_on_1280x720")
        if not params.get("gravity_bug_fixed"):
            failures.append("player_falls_through_platform_edge")

        return TestReport(
            passed=len(failures) == 0,
            failures=failures,
            observed_state={"active_planner": params.get("planner_algorithm")},
        )

    def apply_automated_fix(report: TestReport, ctx: Dict[str, Any]) -> bool:
        params = ctx["algo_params"]
        fixed_something = False
        for err in report.failures:
            if "ui_hud_overlap" in err and not params.get("ui_overlap_fixed"):
                params["ui_overlap_fixed"] = True
                fixed_something = True
                print("  -> Patched HUD layout scaling & anchor constraints.")
            elif "falls_through_platform" in err and not params.get("gravity_bug_fixed"):
                params["gravity_bug_fixed"] = True
                fixed_something = True
                print("  -> Patched continuous collision & swept platform bounds.")
        return fixed_something

    qa_agent = SelfHealingQAAgent(
        test_runner=run_app_and_game_tests,
        code_or_config_fixer=apply_automated_fix,
        research_bot=research_bot,
        algo_params=algo_params,
    )
    qa_agent.run_healing_loop({"algo_params": algo_params})

    # --- Simulated Gameplay Loop for Self-Improvement & Exploit Discovery ---
    game_state = {"pos": 0, "health": 100, "score": 0.0, "steps": 0}
    actions = ["move_right", "jump_dash", "collect_orb", "guard"]

    def reset_game() -> str:
        game_state.update({"pos": 0, "health": 100, "score": 0.0, "steps": 0})
        return "pos:0|hp:100"

    def step_game(action: str, params: Dict[str, Any]) -> tuple:
        game_state["steps"] += 1
        reward = -0.2  # small step cost to encourage efficiency
        anomaly = None

        if action == "move_right":
            game_state["pos"] += 2
            reward += 2.0
        elif action == "jump_dash":
            game_state["pos"] += 4
            reward += 3.5
            # Detect unintended wall/boundary skip or high-speed exploit
            if game_state["pos"] > 18 and params.get("planner_algorithm") != "baseline_greedy":
                reward += 4.0
                anomaly = {"type": "boundary_shortcut_exploit", "pos": game_state["pos"]}
        elif action == "collect_orb":
            reward += 4.5 if game_state["pos"] % 2 == 0 else 1.0
        elif action == "guard":
            reward += 0.5

        game_state["score"] += reward
        done = game_state["steps"] >= 15 or game_state["pos"] >= 24
        if game_state["pos"] >= 24:
            reward += 10.0

        next_state = f"pos:{min(game_state['pos'], 24)}|hp:{game_state['health']}"
        return next_state, reward, done, {"anomaly": anomaly}

    gameplay_bot = SelfImprovingPlaytestBot(
        step_env_fn=step_game,
        reset_env_fn=reset_game,
        actions=actions,
        research_bot=research_bot,
        algo_params=qa_agent.algo_params,
    )

    summary = gameplay_bot.train_and_playtest(
        episodes=20,
        max_steps_per_episode=15,
        target_score=14.0,
    )

    print("\n=== FINAL AUTONOMOUS RUN SUMMARY ===")
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()