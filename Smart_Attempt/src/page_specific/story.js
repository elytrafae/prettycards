
import {ExecuteWhen} from "/src/libraries/pre_load/event_ensure.js";
import {SavedDeckSelector, dummy_skin, SaveSelectedDeck, LoadSelectedDeck} from "/src/libraries/decks/deck_selector.js";
import {DeckEditor} from "/src/libraries/decks/deck_editor.js";
import {artifactDisplay} from "/src/libraries/artifact_display.js";
import {translationManager} from "../libraries/translation/translation_manager";

import { loadCSS } from "../libraries/css_loader";
import css from "../css/Story.css";
loadCSS(css);

const $ = window.$;
const DECKS_READY = "SoulSelector:decksLoaded PrettyCards:onArtifacts PrettyCards:TranslationExtReady";
const deckSelector = new SavedDeckSelector();

function GetSelectedDeck() {
	const { id, soul } = LoadSelectedDeck();
	const deck = deckSelector.getDeckBySoulAndId(soul, id);
	return deck && deckSelector.IsValidDeck(deck) ? deck : null;
}

function ShowSelectedDeck(dialog) {
	const body = dialog.getModalBody();
	const container = body.find(".PrettyCards_StoryDeck").empty();
	const select = body.find("#story-deck").empty();
	const deck = GetSelectedDeck();
	if (deck) {
		deckSelector.appendCardDeck(container, deck, true);
		const artifacts = $('<div class="PrettyCards_StoryDeckArtifacts"></div>').appendTo(container);
		deck.artifacts.forEach((id) => artifacts.append(artifactDisplay.ReturnArtifactIcon(id)).append(" "));
		$("<option>").val(deck.soul).appendTo(select);
		select.val(deck.soul);
	} else {
		deckSelector.appendCardDeck(container, {
			soul: "UNIVERSAL",
			id: -1,
			name: window.$.i18n("pc-play-error"),
			cards: [],
			artifacts: [],
			image: dummy_skin,
			description: window.$.i18n("pc-play-nodeck"),
		}, true);
	}
	dialog.getButton("story-launch").toggleEnable(Boolean(deck));
}

function OpenDeckPicker(storyDialog) {
	const picker = new SavedDeckSelector();
	const container = document.createElement("DIV");
	picker.callback = function (deck) {
		SaveSelectedDeck(deck);
		ShowSelectedDeck(storyDialog);
		pickerDialog.close();
	};
	picker.AppendTo(container);
	const pickerDialog = window.BootstrapDialog.show({
		title: window.$.i18n("story-choose-deck"),
		size: window.BootstrapDialog.SIZE_WIDE,
		message: container,
		buttons: [{
			label: window.$.i18n("dialog-close"),
			cssClass: "btn-danger",
			action(dialog) {
				dialog.close();
			},
		}],
	});
}

function LoadStoryDecks(dialog) {
	const body = dialog.getModalBody();
	const select = body.find("#story-deck").hide();
	body.find(".story-deck-status").empty();
	dialog.getButton("story-launch").disable();
	if (body.find(".PrettyCards_StoryDeck").length === 0) {
		$('<div class="PrettyCards_StoryDeck"></div>')
			.insertAfter(select)
			.on("click", () => OpenDeckPicker(dialog));
	}
	ExecuteWhen(DECKS_READY, () => ShowSelectedDeck(dialog));
}

function WrapStartStoryFight(startStoryFight) {
	return function (fightId, soul, dialog) {
		if (!soul) {
			startStoryFight(fightId, soul, dialog);
			return;
		}
		const deck = GetSelectedDeck();
		if (!deck) {
			ShowSelectedDeck(dialog);
			return;
		}
		const body = dialog.getModalBody();
		body.find(".story-deck-error").empty();
		body.find(".story-deck-status").text(window.$.i18n("pc-play-decksetup-text"));
		DeckEditor.ImportDeck(deck, function (status) {
			body.find(".story-deck-status").empty();
			if (status === "success") {
				startStoryFight(fightId, deck.soul, dialog);
				return;
			}
			body.find(".story-deck-error").text(translationManager.getWithFallback("pc-play-importerror-text", "The server did not accept the deck. Please try again."));
			dialog.getButton("story-launch").enable();
		});
	};
}

function InitStory() {
	ExecuteWhen("PrettyCards:onPageLoad", function () {
		if (typeof window.startStoryFight !== "function" || typeof window.loadStoryDecks !== "function") {
			console.warn("PrettyCards: could not hook the Story page deck selection");
			return;
		}
		window.startStoryFight = WrapStartStoryFight(window.startStoryFight);
		window.loadStoryDecks = LoadStoryDecks;
	});
}

export {InitStory};
