using UnityEngine;

namespace ShootAR {
	public struct Orbit
	{
		public Vector3 direction;
		public Vector3 centerPoint;
		public Vector3 perpendicularAxis;

		public Orbit(
			Vector3 direction, Vector3 centerPoint, Vector3 perpendicularAxis) {
			this.direction = direction;
			this.centerPoint = centerPoint;
			this.perpendicularAxis = perpendicularAxis;
		}

		/// <summary>
		/// Create a circular orbit around <see cref="centerPoint"/>.
		/// </summary>
		/// <param name="point">A point on the orbit.</param>
		/// <param name="centerPoint">The center of the orbit.</param>
		/// <param name="clockwise">Orbit direction.</param>
		public Orbit(
			Vector3 point, Vector3 centerPoint, bool clockwise = true) {
			direction = centerPoint - point;
			this.centerPoint = centerPoint;
			Vector3 referenceAxis = clockwise ? Vector3.left : Vector3.right;
			perpendicularAxis = Vector3.Cross(direction * 0.5f, referenceAxis);
			if (perpendicularAxis == Vector3.zero)
				perpendicularAxis = Vector3.Cross(direction * 0.5f, Vector3.up);
		}
	}
}
