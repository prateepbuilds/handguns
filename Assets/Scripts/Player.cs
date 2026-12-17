using System.Collections;
using UnityEngine;
using UnityEngine.UI;

namespace ShootAR {
	[RequireComponent(typeof(AudioSource), typeof(CapsuleCollider))]
	public class Player : MonoBehaviour
	{
		/// <summary>Maximum allowed health for player.</summary>
		public const sbyte MAXIMUM_HEALTH = 6;
		private const float SHOT_COOLDOWN = 0.50f;
		private const float DAMAGE_COOLDOWN = 1f;
		private const float BULLET_PLUS_FLOAT_TIME = 3f;
		private const float BULLET_PLUS_FADE_TIME = 1.5f;

		[SerializeField]
		private GameObject[] healthIndicator = new GameObject[MAXIMUM_HEALTH];

		[Range(0, MAXIMUM_HEALTH), SerializeField]
		private int health;
		[Range(0, 999), SerializeField]
		private int ammo;

		private float nextFire;
		private float nextDamage;
		private float cooldownMultiplier = 1f;
		private Coroutine bulletPlusRoutine;
		private Coroutine rapidFireRoutine;

		[SerializeField] private GameState gameState;
		private AudioSource audioSource;
#pragma warning disable CS0649
		[SerializeField] private AudioClip shotSfx;
		[SerializeField] private Text bulletCount;
		[SerializeField] private Text bulletPlus;
#pragma warning restore CS0649

		/// <summary>
		/// Player's health. Drops to zero triggers game over.
		/// </summary>
		public int Health {
			get => health;
			set {
				health = Mathf.Clamp(value, 0, MAXIMUM_HEALTH);
				if (health == 0 && gameState != null)
					gameState.GameOver = true;
				UpdateHealthUI();
			}
		}

		private void UpdateHealthUI() {
			if (healthIndicator == null || healthIndicator.Length == 0)
				return;

			int count = Mathf.Min(MAXIMUM_HEALTH, healthIndicator.Length);
			for (int i = 0; i < count; i++) {
				if (healthIndicator[i] != null)
					healthIndicator[i].SetActive(i < health);
			}
		}

		/// <summary>
		/// The amount of bullets the player has.
		/// </summary>
		public int Ammo {
			get => ammo;
			set {
				int delta = value - ammo;
				if (bulletPlus != null && delta > 0) {
					bulletPlus.text = $"+{delta}";
					if (bulletPlusRoutine != null)
						StopCoroutine(bulletPlusRoutine);
					bulletPlusRoutine = StartCoroutine(FadeBulletPlus());
				}

				ammo = Mathf.Clamp(value, 0, 999);
				if (bulletCount != null)
					bulletCount.text = ammo.ToString();
			}
		}

		private IEnumerator FadeBulletPlus() {
			bulletPlus.gameObject.SetActive(true);
			bulletPlus.CrossFadeAlpha(1f, 0f, true);

			yield return new WaitForSecondsRealtime(BULLET_PLUS_FLOAT_TIME);

			bulletPlus.CrossFadeAlpha(0f, BULLET_PLUS_FADE_TIME, true);
			yield return new WaitForSecondsRealtime(BULLET_PLUS_FADE_TIME);

			bulletPlus.gameObject.SetActive(false);
			bulletPlusRoutine = null;
		}

		public bool HasArmor { get; set; }
		public bool CanShoot { get; set; } = true;

		public static Player Create(
			int health = MAXIMUM_HEALTH, Camera camera = null,
			int ammo = 0, GameState gameState = null) {
			Player player =
				new GameObject(nameof(Player)).AddComponent<Player>();

			Transform healthUI = new GameObject("HealthUI").transform;
			for (int i = 0; i < MAXIMUM_HEALTH; i++) {
				player.healthIndicator[i] = new GameObject("HealthIndicator");
				player.healthIndicator[i].transform.SetParent(healthUI, false);
			}

			player.Health = health;
			player.Ammo = ammo;
			player.gameState = gameState;
			if (camera != null)
				camera.tag = "MainCamera";

			var collider = player.GetComponent<CapsuleCollider>();
			collider.radius = 0.5f;
			collider.height = 1.9f;
			collider.isTrigger = true;

			return player;
		}

		/// <summary>
		/// Activates temporary rapid-fire overdrive for a set duration.
		/// </summary>
		public void ActivateRapidFire(
			float duration = 8f, float multiplier = 0.4f) {
			if (rapidFireRoutine != null)
				StopCoroutine(rapidFireRoutine);

			rapidFireRoutine =
				StartCoroutine(RapidFireRoutine(duration, multiplier));
		}

		private IEnumerator RapidFireRoutine(float duration, float multiplier) {
			cooldownMultiplier = Mathf.Clamp(multiplier, 0.1f, 1f);
			yield return new WaitForSeconds(duration);
			cooldownMultiplier = 1f;
			rapidFireRoutine = null;
		}

		/// <summary>
		/// Instantiate a bullet if ammo and cooldown allow.
		/// </summary>
		public Bullet Shoot() {
			if (!CanShoot || Ammo <= 0 || Time.time < nextFire)
				return null;

			Bullet bullet = Spawnable.Pool<Bullet>.Instance.RequestObject();
			if (bullet == null)
				return null;

			Ammo--;
			nextFire = Time.time + SHOT_COOLDOWN * cooldownMultiplier;
			if (shotSfx != null && audioSource != null)
				audioSource.PlayOneShot(shotSfx);

			bullet.transform.position = Vector3.zero;
			bullet.transform.rotation = Camera.main != null
				? Camera.main.transform.rotation
				: Quaternion.identity;
			bullet.gameObject.SetActive(true);
			return bullet;
		}

		private void Start() {
			audioSource = GetComponent<AudioSource>();
			if (bulletCount != null)
				bulletCount.text = Ammo.ToString();
			UpdateHealthUI();
		}

		/// <summary>
		/// Reduces player's health by <paramref name="damage"/>.
		/// </summary>
		public void GetDamaged(int damage) {
			if (damage <= 0 || Time.time < nextDamage)
				return;

			nextDamage = Time.time + DAMAGE_COOLDOWN;

			if (HasArmor) {
				HasArmor = false;
				return;
			}

			Health -= damage;
		}

		private void OnDestroy() {
			if (healthIndicator == null)
				return;

			foreach (GameObject indicator in healthIndicator) {
				if (indicator != null)
					Destroy(indicator);
			}
		}
	}
}
