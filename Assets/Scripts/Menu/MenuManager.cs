using UnityEngine;
using UnityEngine.SceneManagement;

namespace ShootAR.Menu {
	/// <remarks>
	/// Functions are assigned as button events through the Inspector.
	/// </remarks>
	[RequireComponent(typeof(AudioSource))]
	public class MenuManager : MonoBehaviour
	{
		private AudioSource sfx;

		[SerializeField] private GameObject mainMenu;
		[SerializeField] private GameObject subMenu;
		[SerializeField] private GameObject creditsMenu;
		[SerializeField] private GameObject startMenu;
		[SerializeField] private GameObject waveEditorMenu;
		[SerializeField] private GameObject highscoreMenu;
		[SerializeField] private AudioClip select;
		[SerializeField] private AudioClip back;

		private void Awake() {
#if UNITY_ANDROID && !UNITY_EDITOR
			Debug.unityLogger.logEnabled = false;
#endif
		}

		private void Start() {
			Time.timeScale = 1f;
			Configuration.Instance.CreateFiles();
			Application.runInBackground = false;
			AudioListener.volume = Configuration.Instance.SoundMuted
				? 0f
				: Configuration.Instance.Volume;

			sfx = GetComponent<AudioSource>();
		}

		public void ToStartMenu() {
			OpenSubMenu(startMenu);
			PlaySfx(select, 1.2f);
		}

		public void StartGame() {
			SceneManager.LoadScene(1);
		}

		public void ToWaveEditor() {
			OpenSubMenu(waveEditorMenu);
			PlaySfx(select, 1.2f);
		}

		public void ToCredits() {
			OpenSubMenu(creditsMenu);
		}

		public void ToHighscores() {
			OpenSubMenu(highscoreMenu);
		}

		public void ToMainMenu() {
			highscoreMenu?.SetActive(false);
			creditsMenu?.SetActive(false);
			startMenu?.SetActive(false);
			waveEditorMenu?.SetActive(false);
			subMenu?.SetActive(false);
			mainMenu?.SetActive(true);

			PlaySfx(back, 1.5f);
		}

		private void OpenSubMenu(GameObject targetPanel) {
			mainMenu?.SetActive(false);
			subMenu?.SetActive(true);
			targetPanel?.SetActive(true);
		}

		private void PlaySfx(AudioClip clip, float volumeScale) {
			if (sfx != null && clip != null)
				sfx.PlayOneShot(clip, volumeScale);
		}

		public void QuitApp() {
			if (Configuration.Instance.UnsavedChanges)
				Configuration.Instance.SaveSettings();

			Application.Quit();

#if UNITY_EDITOR
			UnityEditor.EditorApplication.isPlaying = false;
#endif
		}
	}
}
