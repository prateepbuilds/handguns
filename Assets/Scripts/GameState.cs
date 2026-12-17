using UnityEngine;

namespace ShootAR {
	/// <summary>
	/// Holds the game-state.
	/// </summary>
	public class GameState : MonoBehaviour
	{
		public delegate void GameOverHandler();
		public event GameOverHandler OnGameOver;
		public delegate void RoundWonHandler();
		public event RoundWonHandler OnRoundWon;
		public delegate void PauseHandler();
		public event PauseHandler OnPause;
		public delegate void RoundStartHandler();
		public event RoundStartHandler OnRoundStart;

		private float defaultFixedDeltaTime = 0.02f;
		private bool gameOver;
		private bool roundWon;
		private bool paused;
		private bool roundStarted;

		/// <summary>
		/// Stores the round's index number.
		/// </summary>
		public int Level { get; set; }

		/// <summary>
		/// True when player has lost.
		/// </summary>
		public bool GameOver {
			get => gameOver;
			set {
				gameOver = value;
				if (value) {
					RoundStarted = false;
					OnGameOver?.Invoke();
#if DEBUG
					Debug.Log("Game over");
#endif
				}
			}
		}

		/// <summary>
		/// True when player wins the round.
		/// </summary>
		public bool RoundWon {
			get => roundWon;
			set {
				roundWon = value;
				if (value) {
					RoundStarted = false;
					OnRoundWon?.Invoke();
#if DEBUG
					Debug.Log("Round won");
#endif
				}
			}
		}

		public bool Paused {
			get => paused;
			set {
				paused = value;
				Time.timeScale = value ? 0f : 1f;
				if (!value)
					Time.fixedDeltaTime = defaultFixedDeltaTime;
				if (value)
					OnPause?.Invoke();
			}
		}

		/// <summary>
		/// True when the game is in playable state.
		/// Automatically resets to false at round end or game over.
		/// </summary>
		public bool RoundStarted {
			get => roundStarted;
			set {
				roundStarted = value;
				if (value)
					OnRoundStart?.Invoke();
			}
		}

		private void Awake() {
			if (Time.fixedDeltaTime > 0f)
				defaultFixedDeltaTime = Time.fixedDeltaTime;
		}

		public static GameState Create(int level) {
			GameState state =
				new GameObject(nameof(GameState)).AddComponent<GameState>();
			state.Level = level;
			return state;
		}
	}
}
