using UnityEngine;
using UnityEngine.UI;

namespace ShootAR.Menu {
	public class HighscoreTable : MonoBehaviour
	{
		[SerializeField] private GameObject[] rows;

		private ScoreList scores;

		public void OnEnable() {
			if (rows == null || rows.Length == 0)
				return;

			scores = ScoreList.LoadScores();

			int rowCount = Mathf.Min(rows.Length, ScoreList.POSITIONS);
			for (int i = 0; i < rowCount; i++) {
				if (rows[i] == null)
					continue;

				Text[] column = rows[i].GetComponentsInChildren<Text>();
				if (column == null || column.Length < 2)
					continue;

				(string name, ulong points) scoreInfo = scores[i];
				column[0].text = scoreInfo.name;
				column[1].text = scoreInfo.points.ToString();
			}
		}
	}
}
