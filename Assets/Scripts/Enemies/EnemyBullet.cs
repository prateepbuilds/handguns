using UnityEngine;

namespace ShootAR.Enemies {
	public class EnemyBullet : Boopboop
	{
		private const float DEFAULT_SPEED = 5f;
		private const ulong DEFAULT_POINTS = 5;
		private const float MAX_LIFETIME = 12f;

		private static float? prefabSpeed;
		private static ulong? prefabPointValue;

		private float despawnTime;

		protected override bool CountsAsActiveEnemy => false;

		protected override void Awake() {
			base.Awake();

			if (prefabSpeed == null || prefabPointValue == null) {
				EnemyBullet prefab =
					Resources.Load<EnemyBullet>(Prefabs.ENEMY_BULLET);
				if (prefab != null) {
					prefabSpeed = prefabSpeed ?? prefab.Speed;
					prefabPointValue = prefabPointValue ?? prefab.PointsValue;
				}
				else {
					prefabSpeed = prefabSpeed ?? DEFAULT_SPEED;
					prefabPointValue = prefabPointValue ?? DEFAULT_POINTS;
				}
			}
		}

		protected override void OnEnable() {
			base.OnEnable();
			despawnTime = Time.time + MAX_LIFETIME;
			MoveTo(Vector3.zero);
		}

		private void LateUpdate() {
			if (Time.time >= despawnTime
				|| (!IsMoving && transform.position.sqrMagnitude < 0.01f)) {
				ReturnToPool<EnemyBullet>();
			}
		}

		public override void ResetState() {
			base.ResetState();
			if (prefabSpeed != null)
				Speed = prefabSpeed.Value;
			if (prefabPointValue != null)
				PointsValue = prefabPointValue.Value;
		}

		public override void Attack() => MoveTo(Vector3.zero);

		protected override void Harm(Player target) {
			if (sfx != null && sfx.clip != null)
				AudioSource.PlayClipAtPoint(
					sfx.clip, transform.position, sfx.volume);

			target.GetDamaged(Damage);
			Destroy();
		}

		public override void Destroy() {
			base.Destroy();
			ReturnToPool<EnemyBullet>();
		}
	}
}
