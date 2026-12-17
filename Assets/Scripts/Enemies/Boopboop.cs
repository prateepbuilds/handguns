using UnityEngine;

namespace ShootAR.Enemies {
	/// <summary>
	/// Class of Short-Ranged Enemy.
	/// </summary>
	public abstract class Boopboop : Enemy
	{
		/// <summary>
		/// Cause damage to player on a successful attack.
		/// </summary>
		protected abstract void Harm(Player target);

		protected virtual void OnTriggerEnter(Collider other) {
			Player target = other.GetComponent<Player>()
				?? other.GetComponentInParent<Player>();
			if (target != null)
				Harm(target);
		}
	}
}
