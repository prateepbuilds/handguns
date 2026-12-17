using UnityEngine;

namespace ShootAR {
	public class BulletCapsule : Capsule
	{
		private const int REWARD = 10;

		private static float? prefabSpeed;

		public static BulletCapsule Create(float speed, Player targetPlayer) {
			BulletCapsule capsule = new GameObject(nameof(BulletCapsule))
				.AddComponent<BulletCapsule>();
			capsule.SetBase(speed, targetPlayer);
			return capsule;
		}

		protected void Awake() {
			if (prefabSpeed == null) {
				BulletCapsule prefab =
					Resources.Load<BulletCapsule>(Prefabs.BULLET_CAPSULE);
				prefabSpeed = prefab != null ? prefab.Speed : DEFAULT_SPEED;
			}
		}

		protected override void GivePowerUp() {
			if (player != null)
				player.Ammo += REWARD;
		}

		public override void Destroy() {
			base.Destroy();
			ReturnToPool<BulletCapsule>();
		}

		public override void ResetState() {
			if (prefabSpeed != null)
				Speed = prefabSpeed.Value;
		}
	}
}
