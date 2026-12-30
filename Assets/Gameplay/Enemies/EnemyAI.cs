using UnityEngine;

public class EnemyAI : MonoBehaviour
{
    public float moveSpeed = 3.5f;
    public float detectionRadius = 15.0f;
    public Transform targetPlayer;

    private IEnemyState _currentState;

    private void Start()
    {
        Debug.Log("EnemyAI script started.");
        SetState(new PatrolState(this));
    }

    private void Update()
    {
        _currentState?.Execute();
    }

    public void SetState(IEnemyState newState)
    {
        _currentState?.Exit();
        _currentState = newState;
        _currentState?.Enter();
    }

    public void Patrol()
    {
        transform.Rotate(Vector3.up, 30.0f * Time.deltaTime);

        if (targetPlayer != null && Vector3.Distance(transform.position, targetPlayer.position) <= detectionRadius)
        {
            SetState(new ChaseState(this));
        }
    }

    public void ChasePlayer()
    {
        if (targetPlayer == null)
        {
            SetState(new PatrolState(this));
            return;
        }

        float dist = Vector3.Distance(transform.position, targetPlayer.position);
        if (dist > detectionRadius * 1.5f)
        {
            SetState(new PatrolState(this));
            return;
        }

        Vector3 dir = (targetPlayer.position - transform.position).normalized;
        transform.position += dir * (moveSpeed * Time.deltaTime);
        transform.LookAt(targetPlayer);
    }
}
