using System.IO;

namespace ShootAR {
	public class ScoreList
	{
		/// <summary>Maximum number of positions in list.</summary>
		public const int POSITIONS = 10;

		private readonly string[] names = new string[POSITIONS];
		private readonly ulong[] scores = new ulong[POSITIONS];

		/// <summary>
		/// Returns true if <paramref name="score"/> can enter the table.
		/// </summary>
		public bool Qualifies(ulong score) {
			if (score == 0)
				return false;

			return score > scores[POSITIONS - 1]
				|| string.IsNullOrEmpty(names[POSITIONS - 1]);
		}

		/// <summary>Add score to appropriate position.</summary>
		/// <param name="name">Name of player who achieved the score.</param>
		/// <param name="score">Score to add to list.</param>
		/// <returns>True if added to list.</returns>
		public bool AddScore(string name, ulong score) {
			if (score < scores[POSITIONS - 1]
				&& !string.IsNullOrEmpty(names[POSITIONS - 1]))
				return false;

			for (int i = 0; i < POSITIONS; i++) {
				bool isEmptySlot =
					scores[i] == 0 && string.IsNullOrEmpty(names[i]);
				if (score > scores[i] || (isEmptySlot && score > 0)) {
					for (int j = POSITIONS - 1; j > i; j--) {
						scores[j] = scores[j - 1];
						names[j] = names[j - 1];
					}

					scores[i] = score;
					names[i] = name;
					return true;
				}
			}

			return false;
		}

		/// <summary>
		/// Returns the name and score on the specified position.
		/// </summary>
		public (string name, ulong points) this[int position] =>
			(names[position], scores[position]);

		/// <summary>Load high-score table from file.</summary>
		public static ScoreList LoadScores() {
			var list = new ScoreList();
			FileInfo file = Configuration.Instance.Highscores;
			if (file == null || !file.Exists)
				return list;

			using (var reader = new BinaryReader(file.OpenRead())) {
				for (int i = 0; i < POSITIONS; i++) {
					if (reader.BaseStream.Position >= reader.BaseStream.Length)
						break;

					string entryName = reader.ReadString();
					if (reader.BaseStream.Position >= reader.BaseStream.Length)
						break;

					ulong entryScore = reader.ReadUInt64();
					list.AddScore(entryName, entryScore);
				}
			}

			return list;
		}

		public bool Exists(ulong score) {
			foreach (ulong s in scores) {
				if (s == score)
					return true;
			}

			return false;
		}
	}
}
