using UnityEngine;

namespace ShootAR {
	public class ArmorCapsule : Capsule
	{
		private static float? prefabSpeed;

		public static ArmorCapsule Create(float speed, Player targetPlayer) {
			ArmorCapsule capsule = new GameObject(nameof(ArmorCapsule))
				.AddComponent<ArmorCapsule>();
			capsule.SetBase(speed, targetPlayer);
			return capsule;
		}

		protected void Awake() {
			if (prefabSpeed == null) {
				ArmorCapsule prefab =
					Resources.Load<ArmorCapsule>(Prefabs.ARMOR_CAPSULE);
				prefabSpeed = prefab != null ? prefab.Speed : DEFAULT_SPEED;
			}
		}

		protected override void GivePowerUp() {
			if (player != null)
				player.HasArmor = true;
		}

		public override void Destroy() {
			base.Destroy();
			ReturnToPool<ArmorCapsule>();
		}

		public override void ResetState() {
			if (prefabSpeed != null)
				Speed = prefabSpeed.Value;
		}
	}
}
