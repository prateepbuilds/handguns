using System;
using UnityEngine;

namespace ShootAR.Menu {
	public class ListSelectionController : MonoBehaviour
	{
		private ListElement selected;

		public void Start() {
			var itemTemplate =
				Resources.Load<GameObject>(Prefabs.PATTERN_LIST_CONTENT);
			if (itemTemplate == null)
				return;

			string[] patterns = Configuration.Instance.SpawnPatterns;
			if (patterns == null || patterns.Length == 0)
				return;

			for (int i = 0; i < patterns.Length; i++) {
				GameObject newListItem = Instantiate(itemTemplate);
				newListItem.transform.SetParent(transform, false);

				ListElement element = newListItem.GetComponent<ListElement>();
				if (element != null) {
					element.SetId(i);
					element.SetText(patterns[i]);
				}
			}

			int slot = Configuration.Instance.SpawnPatternSlot;
			selected = Array.Find(
				GetComponentsInChildren<ListElement>(),
				element => element.Id == slot);

			if (selected != null)
				selected.Selected = true;
		}

		public void ChangeSelection(int id) {
			if (selected != null && selected.Id != id)
				selected.Selected = false;

			selected = Array.Find(
				GetComponentsInChildren<ListElement>(),
				element => element.Id == id);

			Configuration.Instance.SpawnPatternSlot = id;
		}

		public void DeleteSelected() {
			if (selected == null
				|| Configuration.Instance.SpawnPatterns.Length <= 1)
				return;

			ListElement deleted = selected;
			int deletedSlot = deleted.Id;

			int nextSlot = deletedSlot != 0 ? deletedSlot - 1 : 1;
			ListElement nextSelected = Array.Find(
				GetComponentsInChildren<ListElement>(),
				element => element.Id == nextSlot);

			Configuration.Instance.SpawnPatternSlot = deletedSlot;
			Configuration.Instance.DeletePattern();

			ListElement[] elements = GetComponentsInChildren<ListElement>();
			foreach (ListElement item in elements) {
				if (item.Id > deletedSlot)
					item.DecrementId();
			}

			DestroyImmediate(deleted.gameObject);

			selected = nextSelected;
			if (selected != null) {
				Configuration.Instance.SpawnPatternSlot = selected.Id;
				selected.Selected = true;
			}
		}
	}
}
