using System;
using System.Collections.Generic;
using System.IO;
using ShootAR.Enemies;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.UI;

namespace ShootAR {
	[RequireComponent(typeof(AudioSource))]
	public class GameManager : MonoBehaviour
	{
		private const int CAPSULE_BONUS_POINTS = 50;
		private const float FIRST_ROUND_AMMO_BONUS = 1.55f;

		[SerializeField] private AudioClip victoryMusic;
		[SerializeField] private ScoreManager scoreManager;
		[SerializeField] private GameState gameState;
		[SerializeField] private Button fireButton;
		[SerializeField] private UIManager ui;
		[SerializeField] private RawImage backgroundTexture;
		[SerializeField] private Player player;

		private Dictionary<Type, List<Spawner>> spawnerGroups;
		private AudioSource audioPlayer;
		private WebCamTexture cam;
		private Stack<Spawner> stashedSpawners;
		private bool readyToRestart;

		private int lastScreenWidth;
		private int lastScreenHeight;
		private int lastVideoWidth;
		private int lastVideoHeight;
		private int lastVideoRotation;
		private bool lastVideoMirrored;

		public static GameManager Create(
			Player player, GameState gameState,
			ScoreManager scoreManager = null,
			AudioClip victoryMusic = null, AudioSource sfx = null,
			Button fireButton = null, RawImage background = null,
			UIManager ui = null) {
			GameManager manager =
				new GameObject(nameof(GameManager)).AddComponent<GameManager>();

			manager.player = player;
			manager.gameState = gameState;
			manager.scoreManager = scoreManager;
			manager.victoryMusic = victoryMusic;
			manager.audioPlayer = sfx;
			manager.fireButton = fireButton;
			manager.backgroundTexture = background
				?? new GameObject("Background").AddComponent<RawImage>();
			manager.ui = ui ?? UIManager.Create(
				uiCanvas: new GameObject("UI"),
				pauseCanvas: new GameObject("PauseScreen"),
				bulletCount: new GameObject("Ammo").AddComponent<Text>(),
				bulletPlus: new GameObject("Ammo Reward").AddComponent<Text>(),
				messageOnScreen: new GameObject("Message").AddComponent<Text>(),
				score: new GameObject("Score").AddComponent<Text>(),
				roundIndex: new GameObject("Level").AddComponent<Text>(),
				sfx: null,
				pauseSfx: null,
				gameState: manager.gameState);

			return manager;
		}

		private void Awake() {
			audioPlayer = GetComponent<AudioSource>();

#if UNITY_ANDROID && !UNITY_EDITOR
			if (!SystemInfo.supportsGyroscope) {
				const string error = "This device does not have Gyroscope";
				if (ui != null && ui.MessageOnScreen != null)
					ui.MessageOnScreen.text = error;
				throw new UnityException(error);
			}

			Input.gyro.enabled = true;

			WebCamDevice[] devices = WebCamTexture.devices;
			for (int i = 0; i < devices.Length; i++) {
				if (!devices[i].isFrontFacing) {
					cam = new WebCamTexture(
						devices[i].name, Screen.width, Screen.height, 30);
					break;
				}
			}

			if (cam == null && devices.Length > 0) {
				cam = new WebCamTexture(
					devices[0].name, Screen.width, Screen.height, 30);
			}
#endif

#if UNITY_EDITOR
			if (cam == null && WebCamTexture.devices.Length > 0)
				cam = new WebCamTexture();
#endif
		}

		private void Start() {
			if (player == null)
				throw new UnityException("Player object not found");
			if (gameState == null)
				throw new UnityException("GameState object not found");

			Screen.sleepTimeout = SleepTimeout.NeverSleep;

			if (cam != null) {
				cam.Play();
				if (backgroundTexture != null) {
					backgroundTexture.texture = cam;
					UpdateCameraBackground(force: true);
				}
			}
			else if (!Application.isEditor) {
				const string error = "This device does not have a rear camera";
				if (ui != null && ui.MessageOnScreen != null)
					ui.MessageOnScreen.text = error;
				throw new UnityException(error);
			}

			fireButton?.onClick.AddListener(() => {
				if (gameState.GameOver) {
					if (readyToRestart)
						SceneManager.LoadScene(1);
				}
				else if (gameState.RoundWon) {
					if (ui != null && ui.MessageOnScreen != null)
						ui.MessageOnScreen.text = string.Empty;
					AdvanceLevel();
				}
				else {
					player.Shoot();
				}
			});

			if (ui != null && ui.BulletCount != null)
				ui.BulletCount.text = player.Ammo.ToString();

			stashedSpawners = new Stack<Spawner>(2);
			spawnerGroups = new Dictionary<Type, List<Spawner>>();

			gameState.Level = 0;

			if (Spawnable.Pool<Bullet>.Instance.Count == 0)
				Spawnable.Pool<Bullet>.Instance.Populate(10);

			AudioListener.volume = Configuration.Instance.SoundMuted
				? 0f
				: Configuration.Instance.Volume;

			AdvanceLevel();
			GC.Collect();
		}

		private void Update() {
			if (cam != null && cam.isPlaying && backgroundTexture != null)
				UpdateCameraBackground(force: false);
		}

		private void UpdateCameraBackground(bool force) {
			if (cam.width <= 16 || cam.height <= 16)
				return;

			bool changed = force
				|| lastScreenWidth != Screen.width
				|| lastScreenHeight != Screen.height
				|| lastVideoWidth != cam.width
				|| lastVideoHeight != cam.height
				|| lastVideoRotation != cam.videoRotationAngle
				|| lastVideoMirrored != cam.videoVerticallyMirrored;

			if (!changed)
				return;

			lastScreenWidth = Screen.width;
			lastScreenHeight = Screen.height;
			lastVideoWidth = cam.width;
			lastVideoHeight = cam.height;
			lastVideoRotation = cam.videoRotationAngle;
			lastVideoMirrored = cam.videoVerticallyMirrored;

			RectTransform rect = backgroundTexture.rectTransform;
			rect.anchorMin = new Vector2(0.5f, 0.5f);
			rect.anchorMax = new Vector2(0.5f, 0.5f);
			rect.pivot = new Vector2(0.5f, 0.5f);
			rect.anchoredPosition = Vector2.zero;
			rect.localScale = Vector3.one;
			rect.localEulerAngles =
				new Vector3(0f, 0f, -cam.videoRotationAngle);

			backgroundTexture.uvRect = cam.videoVerticallyMirrored
				? new Rect(0f, 1f, 1f, -1f)
				: new Rect(0f, 0f, 1f, 1f);

			var parentRect = rect.parent as RectTransform;
			float targetWidth = parentRect != null && parentRect.rect.width > 0f
				? parentRect.rect.width
				: Screen.width;
			float targetHeight = parentRect != null
				&& parentRect.rect.height > 0f
				? parentRect.rect.height
				: Screen.height;

			float videoRatio = (float)cam.width / cam.height;
			bool isRotated = (Mathf.Abs(cam.videoRotationAngle) % 180) == 90;

			float localWidth;
			float localHeight;
			if (isRotated) {
				float targetRatio = targetWidth / targetHeight;
				if (targetRatio > 1f / videoRatio) {
					localHeight = targetWidth;
					localWidth = localHeight * videoRatio;
				}
				else {
					localWidth = targetHeight;
					localHeight = localWidth / videoRatio;
				}
			}
			else {
				float targetRatio = targetWidth / targetHeight;
				if (targetRatio > videoRatio) {
					localWidth = targetWidth;
					localHeight = localWidth / videoRatio;
				}
				else {
					localHeight = targetHeight;
					localWidth = localHeight * videoRatio;
				}
			}

			rect.sizeDelta = new Vector2(localWidth, localHeight);
		}

		private void OnEnable() {
			if (gameState == null)
				return;

			gameState.OnGameOver += OnGameOver;
			gameState.OnRoundWon += OnRoundWon;
		}

		private void FixedUpdate() {
			if (!gameState.RoundStarted || gameState.GameOver)
				return;

			bool spawnersStopped = true;
			foreach (var pair in spawnerGroups) {
				if (!pair.Key.IsSubclassOf(typeof(Enemy)))
					continue;

				foreach (Spawner spawner in pair.Value) {
					if (spawner.IsSpawning) {
						spawnersStopped = false;
						break;
					}
				}

				if (!spawnersStopped)
					break;
			}

			if (spawnersStopped && Enemy.ActiveEnemyCount == 0) {
				gameState.RoundWon = true;
			}
			else if (Enemy.ActiveEnemyCount > 0
				&& Bullet.ActiveCount == 0
				&& player.Ammo == 0) {
				gameState.GameOver = true;
			}
		}

		private void OnDisable() {
			if (gameState == null)
				return;

			gameState.OnGameOver -= OnGameOver;
			gameState.OnRoundWon -= OnRoundWon;
		}

		private void OnDestroy() {
			Screen.sleepTimeout = SleepTimeout.SystemSetting;

			if (cam != null)
				cam.Stop();

			ClearScene();
		}

		private void OnApplicationQuit() {
			if (Configuration.Instance.UnsavedChanges)
				Configuration.Instance.SaveSettings();

#if UNITY_EDITOR
			UnityEditor.EditorApplication.isPlaying = false;
#endif
		}

		public void OnApplicationPause() {
			if (Configuration.Instance.UnsavedChanges)
				Configuration.Instance.SaveSettings();
		}

		/// <summary>
		/// Configures and starts the next wave.
		/// </summary>
		private void AdvanceLevel() {
			gameState.Level++;
#if DEBUG
			Debug.Log($"Advancing to level {gameState.Level}");
#endif

			Stack<Spawner.SpawnConfig>[] patterns = Spawner.ParseSpawnPattern(
				Configuration.Instance.SpawnPatternFile, gameState.Level);

			Spawner.SpawnerFactory(
				patterns, 0, ref spawnerGroups, ref stashedSpawners);

			int totalEnemies = 0;
			foreach (var group in spawnerGroups) {
				bool isEnemy = group.Key.IsSubclassOf(typeof(Enemy));
				foreach (Spawner spawner in group.Value) {
					spawner.StartSpawning();
					if (isEnemy)
						totalEnemies += spawner.SpawnLimit;
				}
			}

			long difference = (long)player.Ammo - totalEnemies;
			if (difference > 0) {
				scoreManager?.AddScore((ulong)difference * 10UL);
			}
			else if (difference < 0) {
				long needed = -difference;
				if (gameState.Level == 1)
					needed = Mathf.CeilToInt(needed * FIRST_ROUND_AMMO_BONUS);

				player.Ammo += (int)Mathf.Min(needed, int.MaxValue);
			}

			gameState.RoundWon = false;
			gameState.RoundStarted = true;
		}

		/// <summary>
		/// Destroys all spawned objects.
		/// </summary>
		private void ClearScene() {
			if (gameState != null && gameState.RoundWon) {
				Capsule[] capsules = FindObjectsOfType<Capsule>();
				scoreManager?.AddScore(
					(ulong)(capsules.Length * CAPSULE_BONUS_POINTS));
				foreach (Capsule c in capsules)
					c.Destroy();
			}

			Spawnable[] spawnables = FindObjectsOfType<Spawnable>();
			foreach (Spawnable s in spawnables)
				s.Destroy();

#if DEBUG
			Debug.Log("Scene cleared.");
#endif
		}

		public void GoToMenu() {
			if (cam != null)
				cam.Stop();

			SceneManager.LoadScene("MainMenu");
		}

		private void OnGameOver() {
			if (ui != null && ui.MessageOnScreen != null) {
				ui.MessageOnScreen.text =
					"Game Over\n\n" +
					$"Rounds Survived : {gameState.Level}";
			}

			foreach (List<Spawner> spawners in spawnerGroups.Values) {
				foreach (Spawner spawner in spawners)
					spawner.StopSpawning();
			}

			ScoreList highscores = ScoreList.LoadScores();
			ulong finalScore = scoreManager != null ? scoreManager.Score : 0UL;
			if (ui != null && highscores.Qualifies(finalScore)) {
				readyToRestart = false;

				StartCoroutine(ui.AskName(playerName => {
					highscores.AddScore(playerName, finalScore);

					using (var stream = new FileStream(
						Configuration.Instance.Highscores.FullName,
						FileMode.Create,
						FileAccess.Write))
					using (var writer = new BinaryWriter(stream)) {
						for (int i = 0; i < ScoreList.POSITIONS; i++) {
							(string name, ulong points) entry = highscores[i];
							writer.Write(entry.name ?? string.Empty);
							writer.Write(entry.points);
						}
					}

					readyToRestart = true;
				}));
			}
			else {
				readyToRestart = true;
			}

			ClearScene();
		}

		private void OnRoundWon() {
			if (ui != null && ui.MessageOnScreen != null)
				ui.MessageOnScreen.text = "Round Clear!";

			if (audioPlayer != null && victoryMusic != null)
				audioPlayer.PlayOneShot(victoryMusic, 0.7f);

			ClearScene();
		}

#if DEBUG
		private void OnGUI() {
			GUILayout.Label(
				$"Build {Application.version}\n" +
				$"Game Over: {gameState.GameOver}\n" +
				$"Round Over: {gameState.RoundWon}");
		}
#endif
	}
}
