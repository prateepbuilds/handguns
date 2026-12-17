using UnityEngine;
using UnityEngine.UI;

namespace ShootAR.Menu {
	[RequireComponent(typeof(Text))]
	public class ListElement : MonoBehaviour
	{
		private static readonly Color UNSELECTED_BACKGROUND =
			new Color(0.32f, 0.35f, 0.42f, 0.25f);
		private static readonly Color SELECTED_BACKGROUND =
			new Color(0.54f, 0.44f, 0.32f, 0.25f);

		private static int elementsCount;

		[SerializeField] private Text uiText;

		private bool selected;

		public int Id { get; private set; }

		/// <summary>
		/// Assigns an explicit element index.
		/// </summary>
		public void SetId(int id) => Id = id;

		/// <summary>
		/// Decrements <see cref="Id"/> by one.
		/// </summary>
		public int DecrementId() => --Id;

		public void SetText(string value) {
			if (uiText == null)
				uiText = GetComponent<Text>();

			if (uiText != null)
				uiText.text = value;
		}

		public bool Selected {
			get => selected;
			set {
				selected = value;

				Image bg = uiText != null
					? uiText.GetComponentInChildren<Image>()
					: GetComponentInChildren<Image>();
				if (bg != null) {
					bg.color = value
						? SELECTED_BACKGROUND
						: UNSELECTED_BACKGROUND;
				}

				if (value) {
					GetComponentInParent<ListSelectionController>()
						?.ChangeSelection(Id);
				}
			}
		}

		public void Awake() {
			Id = elementsCount++;
		}

		public void OnDestroy() {
			elementsCount = Mathf.Max(0, elementsCount - 1);
		}
	}
}
