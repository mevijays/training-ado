package com.contoso.hello;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class HelloControllerTest {

    private final HelloController controller = new HelloController("1.2.3");

    @Test
    void greetsByName() {
        assertThat(controller.hello("Asha"))
            .containsEntry("message", "Hello, Asha")
            .containsEntry("version", "1.2.3");
    }

    @Test
    void blankNameFallsBackToWorld() {
        assertThat(controller.hello("  ")).containsEntry("message", "Hello, world");
    }
}
