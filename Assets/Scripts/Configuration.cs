using System.IO;
using System.Security;
using UnityEngine;
using static ShootAR.Spawner;

namespace ShootAR {
	/// <summary>
	/// Contains persistent game settings across scenes and sessions.
	/// </summary>
	public class Configuration
	{
		private const string CONFIG_FILE = "config";
		public const string PATTERNS_DIR = "spawnpatterns";
		public const string PATTERN_NAMES = "patternnames";
		public const string HIGHSCORES_DIR = "highscores";
		private const string DEFAULT_PATTERN = "DefaultSpawnPattern";
		private const string DEFAULT_PATTERN_FILE =
			PATTERNS_DIR + "/" + DEFAULT_PATTERN + ".xml";

		private static Configuration instance;
		public static Configuration Instance {
			get {
				if (instance == null)
					instance = new Configuration();

				return instance;
			}
		}

		private delegate void SlotChangedHandler();
		private event SlotChangedHandler OnSlotChanged;

		public delegate void BgmMutedHandler();
		public event BgmMutedHandler OnBgmToggle;

		private readonly FileInfo configFile;
		private readonly DirectoryInfo patternsDir;
		private readonly FileInfo patternNames;
		private readonly DirectoryInfo highscoresDir;

		private int spawnPatternSlot;
		private bool soundMuted;
		private bool bgmMuted;
		private float volume = 1f;

		/// <summary>The chosen spawn pattern's index.</summary>
		public int SpawnPatternSlot {
			get => spawnPatternSlot;
			set {
				int clamped = SpawnPatterns != null && SpawnPatterns.Length > 0
					? Mathf.Clamp(value, 0, SpawnPatterns.Length - 1)
					: 0;
				if (spawnPatternSlot == clamped)
					return;

				spawnPatternSlot = clamped;
				UnsavedChanges = true;
				OnSlotChanged?.Invoke();
			}
		}

		/// <summary>Names of loaded spawn patterns.</summary>
		public string[] SpawnPatterns { get; private set; }

		/// <summary>The chosen spawn pattern's name.</summary>
		public string SpawnPattern => SpawnPatterns[SpawnPatternSlot];

		/// <summary>The chosen spawn pattern's file.</summary>
		public string SpawnPatternFile =>
			Path.Combine(patternsDir.FullName, $"{SpawnPattern}.xml");

		public bool SoundMuted {
			get => soundMuted;
			set {
				soundMuted = value;
				UnsavedChanges = true;
			}
		}

		public bool BgmMuted {
			get => bgmMuted;
			set {
				bgmMuted = value;
				UnsavedChanges = true;
				OnBgmToggle?.Invoke();
			}
		}

		public float Volume {
			get => volume;
			set {
				volume = Mathf.Clamp01(value);
				UnsavedChanges = true;
			}
		}

		/// <summary>
		/// True when settings have changed and have not been saved yet.
		/// </summary>
		public bool UnsavedChanges { get; private set; }

		/// <summary>File where high-scores are stored.</summary>
		public FileInfo Highscores { get; private set; }

		private Configuration() {
			patternsDir = new DirectoryInfo(Path.Combine(
				Application.persistentDataPath, PATTERNS_DIR));
			patternNames = new FileInfo(Path.Combine(
				Application.persistentDataPath, PATTERN_NAMES));
			configFile = new FileInfo(Path.Combine(
				Application.persistentDataPath, CONFIG_FILE));
			highscoresDir = new DirectoryInfo(Path.Combine(
				Application.persistentDataPath, HIGHSCORES_DIR));

			if (configFile.Exists) {
				using (var reader = new BinaryReader(configFile.OpenRead())) {
					soundMuted = reader.ReadBoolean();
					bgmMuted = reader.ReadBoolean();
					volume = Mathf.Clamp01(reader.ReadSingle());
					spawnPatternSlot = reader.ReadInt32();
				}
			}

			CreateFiles();
			LoadPatternNames();

			if (spawnPatternSlot < 0
				|| spawnPatternSlot >= SpawnPatterns.Length)
				spawnPatternSlot = 0;

			UpdateHighscoreReference();

			OnSlotChanged += UpdateHighscoreReference;
		}

		private void LoadPatternNames() {
			using (var reader = new BinaryReader(patternNames.OpenRead())) {
				int nameCount = reader.ReadInt32();
				SpawnPatterns = new string[nameCount];

				for (int i = 0; i < nameCount; i++) {
					SpawnPatterns[i] = reader.ReadString();
					string scoresPath = Path.Combine(
						highscoresDir.FullName, SpawnPatterns[i]);
					if (!File.Exists(scoresPath)) {
						LocalFiles.CopyResourceToPersistentData(
							"highscores-null",
							Path.Combine(HIGHSCORES_DIR, SpawnPatterns[i]));
					}
				}
			}
		}

		private void UpdateHighscoreReference() {
			if (SpawnPatterns == null || SpawnPatterns.Length == 0)
				return;

			Highscores = new FileInfo(Path.Combine(
				highscoresDir.FullName, SpawnPattern));

			if (!Highscores.Exists) {
				LocalFiles.CopyResourceToPersistentData(
					"highscores-null",
					Path.Combine(HIGHSCORES_DIR, SpawnPattern));
			}
		}

		public void SaveSettings() {
			using (var stream = new FileStream(
				configFile.FullName, FileMode.Create, FileAccess.Write))
			using (var writer = new BinaryWriter(stream)) {
				writer.Write(SoundMuted);
				writer.Write(BgmMuted);
				writer.Write(Volume);
				writer.Write(SpawnPatternSlot);
			}

			UnsavedChanges = false;
		}

		/// <summary>Save spawn pattern in file.</summary>
		public void SaveSpawnPattern(SpawnConfig[][] pattern, int slot) {
			if (pattern == null || slot < 0 || slot >= SpawnPatterns.Length)
				return;

			string filePath = Path.Combine(
				patternsDir.FullName, $"{SpawnPatterns[slot]}.xml");

			using (TextWriter writer = new StreamWriter(filePath, false)) {
				writer.WriteLine("<?xml version=\"1.0\" encoding=\"UTF-8\"?>");
				writer.WriteLine("<spawnerconfiguration>");

				foreach (SpawnConfig[] level in pattern) {
					writer.WriteLine("\t<level>");

					foreach (SpawnConfig config in level) {
						string typeName = SecurityElement.Escape(
							config.type?.Name ?? string.Empty);
						writer.WriteLine(
							$"\t\t<spawnable type=\"{typeName}\">");
						writer.WriteLine("\t\t\t<pattern>");
						writer.WriteLine(
							$"\t\t\t\t<limit>{config.limit}</limit>");
						writer.WriteLine(
							$"\t\t\t\t<rate>{config.rate}</rate>");
						writer.WriteLine(
							$"\t\t\t\t<delay>{config.delay}</delay>");
						string maxDist = config.maxDistance.ToString();
						string minDist = config.minDistance.ToString();
						writer.WriteLine(
							$"\t\t\t\t<maxDistance>{maxDist}</maxDistance>");
						writer.WriteLine(
							$"\t\t\t\t<minDistance>{minDist}</minDistance>");
						writer.WriteLine("\t\t\t</pattern>");
						writer.WriteLine("\t\t</spawnable>");
					}

					writer.WriteLine("\t</level>");
				}

				writer.WriteLine("</spawnerconfiguration>");
			}
		}

		/// <summary>Create default config files if they don't exist.</summary>
		public void CreateFiles() {
			if (!configFile.Exists)
				SaveSettings();

			if (!patternNames.Exists) {
				using (var stream = new FileStream(
					patternNames.FullName, FileMode.Create, FileAccess.Write))
				using (var writer = new BinaryWriter(stream)) {
					writer.Write(1);
					writer.Write(DEFAULT_PATTERN);
				}
			}

			if (!patternsDir.Exists)
				patternsDir.Create();

			if (patternsDir.GetFiles().Length == 0) {
				LocalFiles.CopyResourceToPersistentData(
					DEFAULT_PATTERN, DEFAULT_PATTERN_FILE);
			}

			if (!highscoresDir.Exists)
				highscoresDir.Create();
		}

		/// <summary>Delete selected pattern.</summary>
		public void DeletePattern() {
			if (SpawnPatterns == null || SpawnPatterns.Length <= 1)
				return;

			string deleted = SpawnPattern;
			string deletedFile = SpawnPatternFile;
			FileInfo deletedHighscores = Highscores;

			if (File.Exists(deletedFile))
				File.Delete(deletedFile);

			using (var stream = new FileStream(
				patternNames.FullName, FileMode.Create, FileAccess.Write))
			using (var writer = new BinaryWriter(stream)) {
				writer.Write(SpawnPatterns.Length - 1);
				foreach (string pattern in SpawnPatterns) {
					if (pattern != deleted)
						writer.Write(pattern);
				}
			}

			LoadPatternNames();

			if (spawnPatternSlot >= SpawnPatterns.Length)
				spawnPatternSlot = SpawnPatterns.Length - 1;

			if (deletedHighscores != null && deletedHighscores.Exists)
				deletedHighscores.Delete();

			UpdateHighscoreReference();
		}
	}
}
