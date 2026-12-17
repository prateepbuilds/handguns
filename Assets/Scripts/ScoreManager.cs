using UnityEngine;
using UnityEngine.UI;

namespace ShootAR {
	public class ScoreManager : MonoBehaviour
	{
		[SerializeField] private Text scoreLabel;

		public ulong Score { get; private set; }

		public static ScoreManager Create(
			Text scoreLabel = null, ulong score = 0) {
			ScoreManager manager = new GameObject(nameof(ScoreManager))
				.AddComponent<ScoreManager>();
			manager.Score = score;
			manager.scoreLabel = scoreLabel;
			return manager;
		}

		private void Start() {
			UpdateLabel();
		}

		/// <summary>
		/// Adds points to the score and updates the GUI.
		/// </summary>
		/// <param name="points">The amount of points to add.</param>
		public void AddScore(ulong points) {
			Score += points;
			UpdateLabel();
		}

		private void UpdateLabel() {
			if (scoreLabel != null)
				scoreLabel.text = "Score: " + Score;
		}
	}
}
