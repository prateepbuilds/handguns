using UnityEngine;

namespace ShootAR.Enemies {
	[RequireComponent(typeof(CapsuleCollider))]
	public class Drone : Pyoopyoo
	{
		protected const float SHOOT_DELAY = 6f;
		protected const float MOVE_DELAY = 15f;
		private const float MIN_SAFE_DISTANCE = 10f;

		protected static float? prefabSpeed;
		protected static ulong? prefabPoints;
		protected static int? prefabDamage;

		/// <summary>
		/// Point in time when the next shot is allowed.
		/// </summary>
		protected float nextShot;

		/// <summary>
		/// Point in time when moving to a different spot is allowed.
		/// </summary>
		protected float nextMove;

		public override void ResetState() {
			base.ResetState();
			if (prefabSpeed != null)
				Speed = prefabSpeed.Value;
			if (prefabPoints != null)
				PointsValue = prefabPoints.Value;
			if (prefabDamage != null)
				Damage = prefabDamage.Value;
		}

		protected override void Awake() {
			base.Awake();

			if (prefabSpeed == null
				|| prefabPoints == null
				|| prefabDamage == null) {
				Drone prefab = Resources.Load<Drone>(Prefabs.DRONE);
				if (prefab != null) {
					prefabSpeed = prefabSpeed ?? prefab.Speed;
					prefabPoints = prefabPoints ?? prefab.PointsValue;
					prefabDamage = prefabDamage ?? prefab.Damage;
				}
			}
		}

		protected override void OnEnable() {
			base.OnEnable();
			nextShot = Time.time + Random.Range(5f, 10f);
			nextMove = Time.time + Random.Range(3f, MOVE_DELAY);
		}

		protected void FixedUpdate() {
			if (!AiEnabled)
				return;

			if (Time.time > nextShot) {
				transform.LookAt(Vector3.zero, Vector3.up);
				Shoot();
				nextShot = Time.time + SHOOT_DELAY;
			}

			float safetyDistance =
				MIN_SAFE_DISTANCE - transform.position.magnitude;
			if (safetyDistance > 0f) {
				float randomFactor = Random.Range(10f, 25f);
				Vector3 retreatPoint =
					-transform.forward * (safetyDistance + randomFactor)
					+ Random.insideUnitSphere * randomFactor;

				transform.LookAt(retreatPoint, Vector3.up);
				MoveTo(retreatPoint);
			}
			else if (Time.time > nextMove) {
				Vector3 halfPoint = transform.position * 0.5f;
				float spread = Mathf.Max(
					0f, halfPoint.magnitude - MIN_SAFE_DISTANCE);
				Vector3 location = halfPoint + Random.insideUnitSphere * spread;

				MoveTo(location);
				nextMove = Time.time + MOVE_DELAY;
			}
			else if (!IsMoving) {
				transform.LookAt(Vector3.zero, Vector3.up);
				transform.RotateAround(
					Vector3.zero, Vector3.up, Time.fixedDeltaTime * Speed);
			}
		}

		public override void Destroy() {
			base.Destroy();
			ReturnToPool<Drone>();
		}

		public override void Attack() => Shoot();

		protected override void Shoot() {
			EnemyBullet bullet = Pool<EnemyBullet>.Instance.RequestObject();
			if (bullet == null)
				return;

			Transform origin = bulletSpawnPoint != null
				? bulletSpawnPoint
				: transform;
			bullet.transform.position = origin.position;
			bullet.transform.rotation = origin.rotation;
			bullet.Damage = Damage;
			bullet.gameObject.SetActive(true);

			if (sfx != null && sfx.clip != null)
				sfx.Play();
		}
	}
}
