using System.Collections;
using UnityEngine;

namespace ShootAR.Enemies {
	/// <summary>
	/// Parent class of all types of enemies.
	/// </summary>
	[RequireComponent(typeof(AudioSource))]
	public abstract class Enemy : Spawnable
	{
		protected static ScoreManager score;

		[SerializeField] private ulong pointsValue;
		[Range(-Player.MAXIMUM_HEALTH, Player.MAXIMUM_HEALTH)]
		[SerializeField] private int damage;
		[SerializeField] protected AudioClip attackSfx;
		[SerializeField] protected GameObject explosion;

		protected AudioSource sfx;
		private Coroutine lastMoveAction;
		private bool countedActive;

		/// <summary>
		/// Points added to the player's score when destroyed.
		/// </summary>
		public ulong PointsValue {
			get => pointsValue;
			protected set => pointsValue = value;
		}

		/// <summary>
		/// Damage dealt to the player on attack.
		/// </summary>
		public int Damage {
			get => damage;
			set => damage = value;
		}

		public bool CanMove { get; set; } = true;
		public bool IsMoving { get; protected set; }

		/// <summary>Is attacking and moving AI enabled?</summary>
		public bool AiEnabled { get; set; } = true;

		public static int ActiveCount { get; protected set; }
		public static int ActiveEnemyCount { get; protected set; }

		protected virtual bool CountsAsActiveEnemy => true;

		protected virtual void Awake() {
			if (score == null)
				score = FindObjectOfType<ScoreManager>();
		}

		protected virtual void Start() {
			sfx = GetComponent<AudioSource>();
			if (sfx != null) {
				sfx.clip = attackSfx;
				sfx.volume = 0.3f;
				sfx.playOnAwake = false;
				sfx.maxDistance = 10f;
			}
		}

		protected virtual void OnEnable() {
			if (!countedActive) {
				ActiveCount++;
				if (CountsAsActiveEnemy)
					ActiveEnemyCount++;
				countedActive = true;
			}
		}

		public override void Destroy() {
			score?.AddScore(PointsValue);
			if (explosion != null)
				Instantiate(explosion, transform.position, transform.rotation);
		}

		protected virtual void OnDisable() {
			StopMoving();

			if (countedActive) {
				ActiveCount = Mathf.Max(0, ActiveCount - 1);
				if (CountsAsActiveEnemy)
					ActiveEnemyCount = Mathf.Max(0, ActiveEnemyCount - 1);
				countedActive = false;
			}
		}

		/// <summary>
		/// Move linearly to a point based on <see cref="Spawnable.Speed"/>.
		/// </summary>
		public void MoveTo(Vector3 point) {
			if (!CanMove || Speed <= 0f)
				return;

			if (IsMoving)
				StopMoving();

			IsMoving = true;
			lastMoveAction = StartCoroutine(MoveRoutine(point));
		}

		private IEnumerator MoveRoutine(Vector3 point) {
			Vector3 start = transform.position;
			float distance = Vector3.Distance(start, point);
			if (distance <= Mathf.Epsilon) {
				transform.position = point;
				IsMoving = false;
				lastMoveAction = null;
				yield break;
			}

			float elapsed = 0f;
			while (CanMove && Speed > 0f) {
				elapsed += Time.deltaTime;
				float ratio = Mathf.Clamp01((elapsed * Speed) / distance);
				transform.position = Vector3.Lerp(start, point, ratio);

				if (ratio >= 1f)
					break;

				yield return null;
			}

			IsMoving = false;
			lastMoveAction = null;
		}

		public void StopMoving() {
			if (lastMoveAction == null)
				return;

			StopCoroutine(lastMoveAction);
			lastMoveAction = null;
			IsMoving = false;
		}

		/// <summary>
		/// Orbit around a defined point by an angle based on speed.
		/// </summary>
		public void OrbitAround(Orbit orbit) {
			transform.LookAt(orbit.centerPoint, orbit.perpendicularAxis);
			transform.RotateAround(
				orbit.centerPoint,
				orbit.perpendicularAxis,
				Speed * Time.deltaTime);
		}

		/// <summary>
		/// Command enemy to attack.
		/// </summary>
		public abstract void Attack();

		public override void ResetState() {
			StopMoving();
			CanMove = true;
		}
	}
}
