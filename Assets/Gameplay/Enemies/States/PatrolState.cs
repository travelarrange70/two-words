public class PatrolState : IEnemyState
{
    private EnemyAI ai;

    public PatrolState(EnemyAI ai)
    {
        this.ai = ai;
    }

    public void Enter() { }

    public void Execute()
    {
        ai.Patrol();
    }

    public void Exit() { }
}
