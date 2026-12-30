public class ChaseState : IEnemyState
{
    private EnemyAI ai;

    public ChaseState(EnemyAI ai)
    {
        this.ai = ai;
    }

    public void Enter() { }

    public void Execute()
    {
        ai.ChasePlayer();
    }

    public void Exit() { }
}
