using System;
using System.Collections;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.UI;

namespace ShootAR {
	public class UIManager : MonoBehaviour
	{
		[SerializeField] private GameObject uiCanvas;
		[SerializeField] private GameObject pauseCanvas;
		[SerializeField] private Text bulletCount;
		[SerializeField] private Text bulletPlus;
		[SerializeField] private Text messageOnScreen;
		[SerializeField] private Text score;
		[SerializeField] private Text roundIndex;
		[SerializeField] private GameState gameState;
		private AudioSource sfx;
		[SerializeField] private AudioClip pauseSfx;
#pragma warning disable CS0649
		[SerializeField] private Button pauseToMenuButton;
		[SerializeField] private NameAsker nameAsker;
#pragma warning restore CS0649

		public Text BulletCount {
			get => bulletCount;
			set => bulletCount = value;
		}

		public Text BulletPlus {
			get => bulletPlus;
			set => bulletPlus = value;
		}

		public Text MessageOnScreen {
			get => messageOnScreen;
			set => messageOnScreen = value;
		}

		public Text Score {
			get => score;
			set => score = value;
		}

		public Text RoundIndex {
			get => roundIndex;
			set => roundIndex = value;
		}

		public static UIManager Create(
			GameObject uiCanvas, GameObject pauseCanvas,
			Text bulletCount, Text bulletPlus,
			Text messageOnScreen,
			Text score, Text roundIndex,
			AudioSource sfx, AudioClip pauseSfx,
			GameState gameState) {
			UIManager manager =
				new GameObject(nameof(UIManager)).AddComponent<UIManager>();

			manager.uiCanvas = uiCanvas;
			manager.pauseCanvas = pauseCanvas;
			manager.bulletCount = bulletCount;
			manager.bulletPlus = bulletPlus;
			manager.MessageOnScreen = messageOnScreen;
			manager.Score = score;
			manager.RoundIndex = roundIndex;
			manager.sfx = sfx;
			manager.pauseSfx = pauseSfx;
			manager.gameState = gameState;

			return manager;
		}

		public void Start() {
			if (pauseSfx != null) {
				sfx = gameObject.AddComponent<AudioSource>();
				sfx.clip = pauseSfx;
				sfx.volume = 1f;
			}
			else {
				Debug.LogWarning("Pause audio-clip has not been assigned.");
			}

			pauseToMenuButton?.onClick.AddListener(() => {
				if (gameState != null)
					gameState.Paused = false;
				SceneManager.LoadScene(0);
			});
		}

		public void TogglePauseMenu() {
			if (sfx != null && pauseSfx != null)
				sfx.PlayOneShot(pauseSfx, 1f);

			if (pauseCanvas == null || uiCanvas == null || gameState == null)
				return;

			if (!pauseCanvas.activeSelf) {
				if (RoundIndex != null)
					RoundIndex.text = "Round: " + gameState.Level;
				uiCanvas.SetActive(false);
				pauseCanvas.SetActive(true);
				gameState.Paused = true;
			}
			else {
				uiCanvas.SetActive(true);
				pauseCanvas.SetActive(false);
				gameState.Paused = false;
			}
#if DEBUG
			Debug.Log("UIMANAGER:: TimeScale: " + Time.timeScale);
#endif
		}

		/// <summary>
		/// Waits for player name input and invokes callback.
		/// </summary>
		public IEnumerator AskName(Action<string> nameReturn) {
			if (nameAsker == null) {
				nameReturn?.Invoke(string.Empty);
				yield break;
			}

			nameAsker.gameObject.SetActive(true);
			yield return new WaitWhile(() => nameAsker.PendingQuery);
			nameReturn?.Invoke(nameAsker.InputName);
		}
	}
}
