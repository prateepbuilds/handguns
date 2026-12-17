using UnityEngine;

namespace ShootAR {
	[RequireComponent(typeof(AudioSource))]
	[RequireComponent(typeof(CapsuleCollider))]
	public abstract class Capsule : Spawnable
	{
		protected const float DEFAULT_SPEED = 15f;

		protected static Player player;

		private Vector3 rotation;
		private AudioSource pickUpSfx;

		public bool IsMoving { get; protected set; } = true;

		/// <summary>
		/// Sets base properties for Capsule subclasses.
		/// </summary>
		protected void SetBase(float speed, Player targetPlayer) {
			Speed = speed;
			player = targetPlayer;

			var capsuleCollider = GetComponent<CapsuleCollider>();
			capsuleCollider.isTrigger = true;
			capsuleCollider.radius = 0.5f;
			capsuleCollider.height = 2f;

			gameObject.SetActive(false);
		}

		protected void Start() {
			if (player == null)
				player = FindObjectOfType<Player>();

			rotation = Random.rotation.eulerAngles;
			pickUpSfx = GetComponent<AudioSource>();
		}

		private void Update() {
			transform.Rotate(rotation * Time.deltaTime);

			if (IsMoving) {
				transform.RotateAround(
					Vector3.zero, Vector3.up, Speed * Time.deltaTime);
			}
		}

		public override void Destroy() {
			if (player == null)
				player = FindObjectOfType<Player>();

			GivePowerUp();

			if (pickUpSfx != null && pickUpSfx.clip != null) {
				AudioSource.PlayClipAtPoint(
					pickUpSfx.clip, transform.position, pickUpSfx.volume);
			}
		}

		protected abstract void GivePowerUp();

		public void StartMoving() => IsMoving = true;

		public void StopMoving() => IsMoving = false;
	}
}
